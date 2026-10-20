/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/dashboardRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Alves Kusuki de Almeida - RA 26007007 (@matheuskusukii) -
 *          janela de "próximas do prazo" configurável por ?dias (padrão 7).
 * Descrição: Consultas de agregação para GET /dashboard/resumo (escopo 2.4).
 *            Mesma regra de escopo por perfil de demandaRepository - quem
 *            decide "todos" ou a lista de ids é o service.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import type { ResumoDashboard } from '../domain/tipos.js';
import { paraDemandaDetalhada, type LinhaDemandaDetalhada } from './demandaRepository.js';

/** Quantos dias à frente entram no bloco "próximas do prazo" (escopo 2.4). */
const JANELA_PRAZO_DIAS = 7;

interface LinhaTotal extends RowDataPacket {
  total: number;
}

interface LinhaContagem extends RowDataPacket {
  chave: string;
  quantidade: number;
}

/** Preenche com zero cada chave do enum que não veio na contagem (nenhuma demanda naquele grupo). */
function comZerosParaChavesFaltantes<T extends string>(
  linhas: LinhaContagem[],
  chaves: readonly T[],
): Record<T, number> {
  const contagem = Object.fromEntries(chaves.map((chave) => [chave, 0])) as Record<T, number>;
  for (const linha of linhas) {
    contagem[linha.chave as T] = linha.quantidade;
  }
  return contagem;
}

export async function obterResumo(
  projetosPermitidos: number[] | 'todos',
  // Se ninguém informar a janela, vale o padrão de 7 dias.
  janelaDias: number = JANELA_PRAZO_DIAS,
): Promise<ResumoDashboard> {
  const semProjetoVinculado = projetosPermitidos !== 'todos' && projetosPermitidos.length === 0;
  if (semProjetoVinculado) {
    return {
      total: 0,
      porStatus: comZerosParaChavesFaltantes([], Object.values(StatusDemanda)),
      porPrioridade: comZerosParaChavesFaltantes([], Object.values(Prioridade)),
      porTipo: comZerosParaChavesFaltantes([], Object.values(TipoDemanda)),
      criticasEmAberto: [],
      proximasDoPrazo: [],
    };
  }

  const filtroProjeto =
    projetosPermitidos === 'todos'
      ? ''
      : `WHERE d.projeto_id IN (${projetosPermitidos.map(() => '?').join(', ')})`;
  const parametrosBase = projetosPermitidos === 'todos' ? [] : projetosPermitidos;

  const [linhasTotal] = await pool.execute<LinhaTotal[]>(
    `SELECT COUNT(*) AS total FROM demandas d ${filtroProjeto}`,
    parametrosBase,
  );

  const [linhasStatus] = await pool.execute<LinhaContagem[]>(
    `SELECT d.status AS chave, COUNT(*) AS quantidade FROM demandas d ${filtroProjeto} GROUP BY d.status`,
    parametrosBase,
  );
  const [linhasPrioridade] = await pool.execute<LinhaContagem[]>(
    `SELECT d.prioridade AS chave, COUNT(*) AS quantidade FROM demandas d ${filtroProjeto} GROUP BY d.prioridade`,
    parametrosBase,
  );
  const [linhasTipo] = await pool.execute<LinhaContagem[]>(
    `SELECT d.tipo AS chave, COUNT(*) AS quantidade FROM demandas d ${filtroProjeto} GROUP BY d.tipo`,
    parametrosBase,
  );

  // "Em aberto" para os dois blocos de urgência abaixo = nem concluída nem
  // cancelada (o dashboard.js estático que o Gabriel escreveu já documentava
  // essa regra: demanda cancelada não é problema de ninguém, por mais crítica
  // que fosse).
  const juncaoDemanda = `
    LEFT JOIN projetos p ON p.id = d.projeto_id
    LEFT JOIN usuarios u ON u.id = d.responsavel_id
  `;
  const emAberto = "d.status NOT IN ('CONCLUIDA', 'CANCELADA')";

  const condicaoCriticas = filtroProjeto
    ? `${filtroProjeto} AND d.prioridade = 'CRITICA' AND ${emAberto}`
    : `WHERE d.prioridade = 'CRITICA' AND ${emAberto}`;
  const [linhasCriticas] = await pool.execute<LinhaDemandaDetalhada[]>(
    `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
     FROM demandas d ${juncaoDemanda}
     ${condicaoCriticas}
     ORDER BY (d.prazo_finalizacao IS NULL) ASC, d.prazo_finalizacao ASC`,
    parametrosBase,
  );

  // Inclui prazos já vencidos (sem limite inferior): uma demanda atrasada é
  // mais urgente que uma que ainda vence dentro da janela - mesma regra do
  // dashboard.js estático (comentário "Inclui as já vencidas").
  const condicaoProximas = filtroProjeto
    ? `${filtroProjeto} AND ${emAberto} AND d.prazo_finalizacao IS NOT NULL AND d.prazo_finalizacao <= DATE_ADD(CURDATE(), INTERVAL ? DAY)`
    : `WHERE ${emAberto} AND d.prazo_finalizacao IS NOT NULL AND d.prazo_finalizacao <= DATE_ADD(CURDATE(), INTERVAL ? DAY)`;
  const [linhasProximas] = await pool.execute<LinhaDemandaDetalhada[]>(
    `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
     FROM demandas d ${juncaoDemanda}
     ${condicaoProximas}
     ORDER BY d.prazo_finalizacao ASC`,
    [...parametrosBase, janelaDias],
  );

  return {
    total: linhasTotal[0]?.total ?? 0,
    porStatus: comZerosParaChavesFaltantes(linhasStatus, Object.values(StatusDemanda)),
    porPrioridade: comZerosParaChavesFaltantes(linhasPrioridade, Object.values(Prioridade)),
    porTipo: comZerosParaChavesFaltantes(linhasTipo, Object.values(TipoDemanda)),
    criticasEmAberto: linhasCriticas.map(paraDemandaDetalhada),
    proximasDoPrazo: linhasProximas.map(paraDemandaDetalhada),
  };
}
