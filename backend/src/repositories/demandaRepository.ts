/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/demandaRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Consulta de demandas com os filtros, a busca e a ordenação da
 *            seção 2.3 do escopo, usada pela issue #15 (listagem e resumo do
 *            dashboard). O escopo do usuário (todos os projetos ou só os
 *            vinculados) chega pronto em `projetosPermitidos` - quem decide
 *            isso é o service, olhando o perfil (domain/permissoes.ts).
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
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

export { paraDemandaDetalhada };
export type { LinhaDemandaDetalhada };
