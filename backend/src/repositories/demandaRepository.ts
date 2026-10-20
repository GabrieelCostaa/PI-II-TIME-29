/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/demandaRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Milanez (@milanez8) - acrescentou `projetoExiste`,
 *          `usuarioExiste` e `inserir` (POST /demandas, escopo 2.2.5).
 * Descrição: Consulta de demandas com os filtros, a busca e a ordenação da
 *            seção 2.3 do escopo, usada pela issue #15 (listagem e resumo do
 *            dashboard). O escopo do usuário (todos os projetos ou só os
 *            vinculados) chega pronto em `projetosPermitidos` - quem decide
 *            isso é o service, olhando o perfil (domain/permissoes.ts).
 *            No cadastro, a demanda e o registro CRIACAO do histórico (2.2.7)
 *            são gravados na mesma transação: ou entram os dois, ou nenhum.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { emTransacao, pool } from '../config/database.js';
import { CampoHistorico, StatusDemanda } from '../domain/enums.js';
import type { Prioridade, TipoDemanda } from '../domain/enums.js';
import type { DemandaDetalhada, FiltrosDemanda } from '../domain/tipos.js';

/** Mapeia cada opção de ordenação do contrato (docs/API.md) para a expressão SQL real. */
const EXPRESSAO_POR_ORDENACAO: Record<NonNullable<FiltrosDemanda['ordenarPor']>, string> = {
  // Ordena pelo NÍVEL da prioridade (Baixa < Média < Alta < Crítica), não por
  // ordem alfabética - senão "Alta" viria antes de "Baixa".
  prioridade: "FIELD(d.prioridade, 'BAIXA', 'MEDIA', 'ALTA', 'CRITICA')",
  criadoEm: 'd.criado_em',
  prazoFinalizacao: 'd.prazo_finalizacao',
  status: 'd.status',
};

const TAMANHO_PAGINA_PADRAO = 20;
const TAMANHO_PAGINA_MAXIMO = 100;

interface LinhaDemandaDetalhada extends RowDataPacket {
  id: number;
  projeto_id: number;
  titulo: string;
  descricao: string | null;
  tipo: DemandaDetalhada['tipo'];
  prioridade: DemandaDetalhada['prioridade'];
  status: DemandaDetalhada['status'];
  responsavel_id: number | null;
  criado_por_id: number;
  prazo_finalizacao: string | null;
  criado_em: string;
  atualizado_em: string;
  projeto_nome: string;
  responsavel_nome: string | null;
}

interface LinhaTotal extends RowDataPacket {
  total: number;
}

function paraDemandaDetalhada(linha: LinhaDemandaDetalhada): DemandaDetalhada {
  return {
    id: linha.id,
    projetoId: linha.projeto_id,
    titulo: linha.titulo,
    descricao: linha.descricao,
    tipo: linha.tipo,
    prioridade: linha.prioridade,
    status: linha.status,
    responsavelId: linha.responsavel_id,
    criadoPorId: linha.criado_por_id,
    prazoFinalizacao: linha.prazo_finalizacao,
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
    projetoNome: linha.projeto_nome,
    responsavelNome: linha.responsavel_nome,
  };
}

/**
 * Transforma o texto digitado pelo usuário numa expressão de busca em modo
 * booleano do FULLTEXT (escopo 2.3: busca por título ou descrição). Duas
 * etapas em uma função só porque a segunda só faz sentido depois da primeira:
 *
 * 1. remove os operadores do modo booleano (+ - " * ( ) < > ~ @) do termo -
 *    sem isso, uma aspa desbalanceada ou um "-" sozinho derruba a consulta
 *    inteira com erro de sintaxe do MySQL;
 * 2. transforma cada palavra restante num prefixo obrigatório ("erro pdf" vira
 *    "+erro* +pdf*"), para casar variações da palavra digitada.
 *
 * Devolve string vazia quando não sobra nada buscável (ex.: usuário digitou só
 * pontuação) - o chamador usa isso para decidir se aplica o filtro ou não.
 */
function paraExpressaoBuscaBooleana(busca: string): string {
  const termoSanitizado = busca.replace(/[+\-"*()<>~@]/g, ' ').trim();
  return termoSanitizado
    .split(/\s+/)
    .filter(Boolean)
    .map((palavra) => `+${palavra}*`)
    .join(' ');
}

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
  const parametros: Array<string | number> = [];

  if (projetosPermitidos !== 'todos') {
    // Vinculado a zero projetos: não há nada a listar. Sai antes de montar um
    // "IN ()" vazio, que é erro de sintaxe no MySQL.
    if (projetosPermitidos.length === 0) {
      return { itens: [], total: 0 };
    }
    condicoes.push(`d.projeto_id IN (${projetosPermitidos.map(() => '?').join(', ')})`);
    parametros.push(...projetosPermitidos);
  }

  if (filtros.status) {
    condicoes.push('d.status = ?');
    parametros.push(filtros.status);
  }
  if (filtros.prioridade) {
    condicoes.push('d.prioridade = ?');
    parametros.push(filtros.prioridade);
  }
  if (filtros.tipo) {
    condicoes.push('d.tipo = ?');
    parametros.push(filtros.tipo);
  }
  if (filtros.semResponsavel) {
    condicoes.push('d.responsavel_id IS NULL');
  } else if (filtros.responsavelId) {
    condicoes.push('d.responsavel_id = ?');
    parametros.push(filtros.responsavelId);
  }
  if (filtros.projetoId) {
    condicoes.push('d.projeto_id = ?');
    parametros.push(filtros.projetoId);
  }

  const expressaoBusca = filtros.busca ? paraExpressaoBuscaBooleana(filtros.busca) : '';
  if (expressaoBusca) {
    condicoes.push('MATCH(d.titulo, d.descricao) AGAINST(? IN BOOLEAN MODE)');
    parametros.push(expressaoBusca);
  }

  const onde = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';

  const [linhasTotal] = await pool.execute<LinhaTotal[]>(
    `SELECT COUNT(*) AS total FROM demandas d ${onde}`,
    parametros,
  );
  const total = linhasTotal[0]?.total ?? 0;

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
  // coluna com "?") é seguro - não sobra caminho para injeção de SQL.
  const [linhas] = await pool.execute<LinhaDemandaDetalhada[]>(
    `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
     FROM demandas d
     LEFT JOIN projetos p ON p.id = d.projeto_id
     LEFT JOIN usuarios u ON u.id = d.responsavel_id
     ${onde}
     ORDER BY ${ordenarPor} ${ordem}
     LIMIT ? OFFSET ?`,
    [...parametros, tamanhoPagina, offset],
  );

  return { itens: linhas.map(paraDemandaDetalhada), total };
}

/**
 * GET /demandas/:id - uma demanda com os nomes de projeto e responsável já
 * resolvidos, no mesmo formato de um item da listagem. Quem decide se o
 * usuário pode vê-la é o service (escopo por projeto).
 */
export async function buscarPorId(id: number): Promise<DemandaDetalhada | null> {
  const [linhas] = await pool.execute<LinhaDemandaDetalhada[]>(
    `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
     FROM demandas d
     LEFT JOIN projetos p ON p.id = d.projeto_id
     LEFT JOIN usuarios u ON u.id = d.responsavel_id
     WHERE d.id = ?`,
    [id],
  );
  const linha = linhas[0];
  return linha ? paraDemandaDetalhada(linha) : null;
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

interface LinhaId extends RowDataPacket {
  id: number;
}

/** true se existe um projeto ativo com esse id. */
export async function projetoExiste(projetoId: number): Promise<boolean> {
  const [linhas] = await pool.execute<LinhaId[]>(
    'SELECT id FROM projetos WHERE id = ? AND ativo = TRUE LIMIT 1',
    [projetoId],
  );
  return linhas.length > 0;
}

/** true se existe um usuário ativo com esse id (usado para validar o responsável). */
export async function usuarioExiste(usuarioId: number): Promise<boolean> {
  const [linhas] = await pool.execute<LinhaId[]>(
    'SELECT id FROM usuarios WHERE id = ? AND ativo = TRUE LIMIT 1',
    [usuarioId],
  );
  return linhas.length > 0;
}

/**
 * Grava a demanda e o registro CRIACAO do histórico.
 * Status (ABERTA), criado_em e atualizado_em NÃO são parâmetros: o status vem do
 * valor fixo abaixo e as datas do DEFAULT do MySQL, então nada que o cliente
 * enviar consegue alterá-los (escopo 2.2.3).
 */
export async function inserir(dados: NovaDemanda): Promise<DemandaDetalhada> {
  return emTransacao(async (conexao) => {
    const [resultado] = await conexao.execute<ResultSetHeader>(
      `INSERT INTO demandas
         (projeto_id, titulo, descricao, tipo, prioridade, status,
          responsavel_id, criado_por_id, prazo_finalizacao)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dados.projetoId,
        dados.titulo,
        dados.descricao,
        dados.tipo,
        dados.prioridade,
        StatusDemanda.ABERTA,
        dados.responsavelId,
        dados.criadoPorId,
        dados.prazoFinalizacao,
      ],
    );
    const demandaId = resultado.insertId;

    await conexao.execute(
      `INSERT INTO historico_demanda (demanda_id, usuario_id, campo, valor_anterior, valor_novo)
       VALUES (?, ?, ?, NULL, ?)`,
      [demandaId, dados.criadoPorId, CampoHistorico.CRIACAO, dados.titulo],
    );

    // Lê a demanda de volta no mesmo formato da listagem (reaproveita o mapeamento acima).
    const [linhas] = await conexao.execute<LinhaDemandaDetalhada[]>(
      `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
       FROM demandas d
       LEFT JOIN projetos p ON p.id = d.projeto_id
       LEFT JOIN usuarios u ON u.id = d.responsavel_id
       WHERE d.id = ?`,
      [demandaId],
    );
    const linha = linhas[0];
    if (!linha) throw new Error('Demanda criada não pôde ser lida de volta.');
    return paraDemandaDetalhada(linha);
  });
}

export { paraDemandaDetalhada };
export type { LinhaDemandaDetalhada };
