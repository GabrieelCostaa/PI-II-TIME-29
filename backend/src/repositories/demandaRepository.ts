/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/demandaRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Milanez (@milanez8) - acrescentou `projetoExiste` e
 *          `inserir` (POST /demandas, escopo 2.2.5).
 * Coautor: Gabriel Costa (@GabrieelCostaa) - migração do MySQL para o Oracle.
 * Descrição: Consulta de demandas com os filtros, a busca e a ordenação da
 *            seção 2.3 do escopo, usada pela issue #15 (listagem e resumo do
 *            dashboard). O escopo do usuário (todos os projetos ou só os
 *            vinculados) chega pronto em `projetosPermitidos` - quem decide
 *            isso é o service, olhando o perfil (domain/permissoes.ts).
 *            No cadastro, a demanda e o registro CRIACAO do histórico (2.2.7)
 *            são gravados na mesma transação: ou entram os dois, ou nenhum.
 */

import oracledb from 'oracledb';
import { consultar, consultarUm, emTransacao, executar } from '../config/database.js';
import { CampoHistorico, StatusDemanda } from '../domain/enums.js';
import type { Prioridade, TipoDemanda } from '../domain/enums.js';
import type { DemandaDetalhada, FiltrosDemanda } from '../domain/tipos.js';

/** Mapeia cada opção de ordenação do contrato (docs/API.md) para a expressão SQL real. */
const EXPRESSAO_POR_ORDENACAO: Record<NonNullable<FiltrosDemanda['ordenarPor']>, string> = {
  // Ordena pelo NÍVEL da prioridade (Baixa < Média < Alta < Crítica), não por
  // ordem alfabética - senão "Alta" viria antes de "Baixa". No MySQL isto era
  // FIELD(); no Oracle, um CASE.
  prioridade: `CASE d.prioridade
                 WHEN 'BAIXA' THEN 1 WHEN 'MEDIA' THEN 2
                 WHEN 'ALTA' THEN 3 WHEN 'CRITICA' THEN 4 ELSE 0 END`,
  criadoEm: 'd.criado_em',
  prazoFinalizacao: 'd.prazo_finalizacao',
  status: 'd.status',
};

/**
 * Leitura de uma demanda com os nomes do projeto e do responsável já
 * resolvidos. É a mesma em toda consulta (listagem, detalhes, releitura depois
 * de gravar), para que o resultado tenha sempre as mesmas colunas.
 *
 * As chaves chegam em camelCase: config/database.ts converte os nomes que o
 * Oracle devolve em MAIÚSCULAS, então `projeto_nome` vira `projetoNome` e as
 * linhas já casam com DemandaDetalhada - sem mapeamento manual.
 */
export const SELECT_DEMANDA_DETALHADA = `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
     FROM demandas d
     LEFT JOIN projetos p ON p.id = d.projeto_id
     LEFT JOIN usuarios u ON u.id = d.responsavel_id`;

const TAMANHO_PAGINA_PADRAO = 20;
const TAMANHO_PAGINA_MAXIMO = 100;

/**
 * Monta os binds nomeados de uma consulta construída por partes.
 *
 * Os filtros são opcionais, então a lista de condições muda a cada chamada. Com
 * binds nomeados (`:p0`, `:p1`...) o nome acompanha o valor, e não há risco de
 * trocar a ordem dos parâmetros ao acrescentar um filtro no meio - que é o erro
 * clássico dos binds posicionais.
 */
class Binds {
  private readonly valores: Record<string, oracledb.BindParameter | unknown> = {};

  /** Registra o valor e devolve o nome do bind para usar no SQL. */
  adicionar(valor: unknown): string {
    const nome = `p${Object.keys(this.valores).length}`;
    this.valores[nome] = valor;
    return `:${nome}`;
  }

  comExtras(extras: Record<string, unknown> = {}): oracledb.BindParameters {
    return { ...this.valores, ...extras } as oracledb.BindParameters;
  }
}

/**
 * Transforma o texto digitado numa lista de termos para a busca (escopo 2.3:
 * busca por título ou descrição).
 *
 * O MySQL usava FULLTEXT em modo booleano; o Oracle usa LIKE sobre UPPER()
 * (ver o índice funcional em database/schema.sql). Cada palavra vira um termo
 * que precisa aparecer no título OU na descrição - mantendo o "E" entre as
 * palavras que o modo booleano fazia com "+palavra".
 *
 * `%` e `_` são escapados: sem isso, buscar por "100%" devolveria tudo, já que
 * `%` é curinga no LIKE.
 */
function paraTermosDeBusca(busca: string): string[] {
  return busca
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((palavra) => `%${palavra.toUpperCase().replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
}

/**
 * Página de resultados da listagem e o total de demandas que atendem aos filtros (para
 * o contador da tela).
 */
interface ResultadoListagem {
  itens: DemandaDetalhada[];
  total: number;
}

/**
 * Lista demandas com filtros, busca textual, ordenação e paginação (2.2.9 e 2.3).
 * `projetosPermitidos: 'todos'` para o Administrador; um array de ids (mesmo que
 * vazio) para Líder/Membro, já resolvido pelo service a partir de projeto_membros.
 */
export async function listar(
  filtros: FiltrosDemanda,
  projetosPermitidos: number[] | 'todos',
): Promise<ResultadoListagem> {
  const condicoes: string[] = [];
  const binds = new Binds();

  if (projetosPermitidos !== 'todos') {
    // Vinculado a zero projetos: não há nada a listar. Sai antes de montar um
    // "IN ()" vazio, que é erro de sintaxe.
    if (projetosPermitidos.length === 0) {
      return { itens: [], total: 0 };
    }
    const nomes = projetosPermitidos.map((id) => binds.adicionar(id));
    condicoes.push(`d.projeto_id IN (${nomes.join(', ')})`);
  }

  if (filtros.status) condicoes.push(`d.status = ${binds.adicionar(filtros.status)}`);
  if (filtros.prioridade) condicoes.push(`d.prioridade = ${binds.adicionar(filtros.prioridade)}`);
  if (filtros.tipo) condicoes.push(`d.tipo = ${binds.adicionar(filtros.tipo)}`);

  if (filtros.semResponsavel) {
    condicoes.push('d.responsavel_id IS NULL');
  } else if (filtros.responsavelId) {
    condicoes.push(`d.responsavel_id = ${binds.adicionar(filtros.responsavelId)}`);
  }
  if (filtros.projetoId) condicoes.push(`d.projeto_id = ${binds.adicionar(filtros.projetoId)}`);

  for (const termo of filtros.busca ? paraTermosDeBusca(filtros.busca) : []) {
    const nome = binds.adicionar(termo);
    condicoes.push(
      `(UPPER(d.titulo) LIKE ${nome} ESCAPE '\\' OR UPPER(d.descricao) LIKE ${nome} ESCAPE '\\')`,
    );
  }

  const onde = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';

  const totalLinha = await consultarUm<{ total: number }>(
    `SELECT COUNT(*) AS total FROM demandas d ${onde}`,
    binds.comExtras(),
  );
  const total = totalLinha?.total ?? 0;

  const ordenarPor = EXPRESSAO_POR_ORDENACAO[filtros.ordenarPor ?? 'criadoEm'];
  const ordem = filtros.ordem === 'asc' ? 'ASC' : 'DESC';
  const pagina = Math.max(1, filtros.pagina ?? 1);
  const tamanhoPagina = Math.min(
    TAMANHO_PAGINA_MAXIMO,
    Math.max(1, filtros.tamanhoPagina ?? TAMANHO_PAGINA_PADRAO),
  );
  const offset = (pagina - 1) * tamanhoPagina;

  // ordenarPor/ordem nunca vêm direto da query string aqui: o controller já
  // validou contra a lista fixa de FiltrosDemanda antes de chegar neste ponto,
  // então interpolar essas duas expressões (não dá pra parametrizar nome de
  // coluna com bind) é seguro - não sobra caminho para injeção de SQL.
  //
  // A paginação usa OFFSET/FETCH NEXT, que substitui o LIMIT do MySQL.
  const itens = await consultar<DemandaDetalhada>(
    `${SELECT_DEMANDA_DETALHADA}
     ${onde}
     ORDER BY ${ordenarPor} ${ordem}
     OFFSET :offset ROWS FETCH NEXT :limite ROWS ONLY`,
    binds.comExtras({ offset, limite: tamanhoPagina }),
  );

  return { itens, total };
}

// ---------------------------------------------------------------------------
// POST /demandas - cadastro de demanda (Matheus Milanez, @milanez8)
// ---------------------------------------------------------------------------

/** Dados já validados que o service entrega para gravação. */
export interface NovaDemanda {
  projetoId: number;
  titulo: string;
  descricao: string;
  tipo: TipoDemanda;
  prioridade: Prioridade;
  responsavelId: number | null;
  prazoFinalizacao: string | null;
  criadoPorId: number;
}

/** true se existe um projeto ativo com esse id. */
export async function projetoExiste(projetoId: number): Promise<boolean> {
  const linha = await consultarUm<{ id: number }>(
    'SELECT id FROM projetos WHERE id = :1 AND ativo = 1 FETCH FIRST 1 ROWS ONLY',
    [projetoId],
  );
  return linha !== null;
}

/**
 * Grava a demanda e o registro CRIACAO do histórico.
 * Status (ABERTA), criado_em e atualizado_em NÃO são parâmetros: o status vem do
 * valor fixo abaixo e as datas do DEFAULT do banco, então nada que o cliente
 * enviar consegue alterá-los (escopo 2.2.3).
 */
export async function inserir(dados: NovaDemanda): Promise<DemandaDetalhada> {
  return emTransacao(async (conexao) => {
    const resultado = await executar(
      `INSERT INTO demandas
         (projeto_id, titulo, descricao, tipo, prioridade, status,
          responsavel_id, criado_por_id, prazo_finalizacao)
       VALUES (:projetoId, :titulo, :descricao, :tipo, :prioridade, :status,
               :responsavelId, :criadoPorId, :prazoFinalizacao)
       RETURNING id INTO :id`,
      {
        projetoId: dados.projetoId,
        titulo: dados.titulo,
        descricao: dados.descricao,
        tipo: dados.tipo,
        prioridade: dados.prioridade,
        status: StatusDemanda.ABERTA,
        responsavelId: dados.responsavelId,
        criadoPorId: dados.criadoPorId,
        prazoFinalizacao: dados.prazoFinalizacao,
        // RETURNING ... INTO substitui o insertId do MySQL.
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      conexao,
    );
    const demandaId = (resultado.outBinds as { id: number[] }).id[0];

    await executar(
      `INSERT INTO historico_demanda (demanda_id, usuario_id, campo, valor_anterior, valor_novo)
       VALUES (:demandaId, :usuarioId, :campo, NULL, :valorNovo)`,
      {
        demandaId,
        usuarioId: dados.criadoPorId,
        campo: CampoHistorico.CRIACAO,
        valorNovo: dados.titulo,
      },
      conexao,
    );

    // Lê a demanda de volta no mesmo formato da listagem.
    const demanda = await consultarUm<DemandaDetalhada>(
      `${SELECT_DEMANDA_DETALHADA} WHERE d.id = :1`,
      [demandaId],
      conexao,
    );
    if (!demanda) throw new Error('Demanda criada não pôde ser lida de volta.');
    return demanda;
  });
}
