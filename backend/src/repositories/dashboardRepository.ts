/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/dashboardRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Alves Kusuki de Almeida - RA 26007007 (@matheuskusukii) -
 *          janela de "próximas do prazo" configurável por ?dias (padrão 7).
 * Coautor: Gabriel Costa (@GabrieelCostaa) - migração do MySQL para o Oracle.
 * Descrição: Consultas de agregação para GET /dashboard/resumo (escopo 2.4).
 *            Mesma regra de escopo por perfil de demandaRepository - quem
 *            decide "todos" ou a lista de ids é o service.
 */

import { consultar, consultarUm } from '../config/database.js';
import { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import type { DemandaDetalhada, ResumoDashboard } from '../domain/tipos.js';

/** Quantos dias à frente entram no bloco "próximas do prazo" (escopo 2.4). */
const JANELA_PRAZO_DIAS = 7;

/**
 * Uma linha das contagens agrupadas: o valor do grupo (ex.: "ABERTA") e quantas
 * demandas há nele.
 */
interface LinhaContagem {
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

  // Binds nomeados (:proj0, :proj1...) em vez de posicionais: as consultas
  // abaixo reaproveitam o mesmo conjunto de valores, e algumas acrescentam o
  // bind da janela de dias - com nomes, acrescentar não desloca nada.
  const idsProjeto = projetosPermitidos === 'todos' ? [] : projetosPermitidos;
  const bindsProjeto = Object.fromEntries(idsProjeto.map((id, i) => [`proj${i}`, id]));
  const filtroProjeto =
    projetosPermitidos === 'todos'
      ? ''
      : `WHERE d.projeto_id IN (${idsProjeto.map((_, i) => `:proj${i}`).join(', ')})`;

  const totalLinha = await consultarUm<{ total: number }>(
    `SELECT COUNT(*) AS total FROM demandas d ${filtroProjeto}`,
    bindsProjeto,
  );

  /**
   * Conta as demandas agrupadas por uma coluna (status, prioridade ou tipo). O nome da
   * coluna vem só das três chamadas abaixo, nunca do usuário.
   */
  const contar = (coluna: string) =>
    consultar<LinhaContagem>(
      `SELECT d.${coluna} AS chave, COUNT(*) AS quantidade
         FROM demandas d ${filtroProjeto} GROUP BY d.${coluna}`,
      bindsProjeto,
    );

  const [linhasStatus, linhasPrioridade, linhasTipo] = await Promise.all([
    contar('status'),
    contar('prioridade'),
    contar('tipo'),
  ]);

  // "Em aberto" para os dois blocos de urgência abaixo = nem concluída nem
  // cancelada (o dashboard.js estático que o Gabriel escreveu já documentava
  // essa regra: demanda cancelada não é problema de ninguém, por mais crítica
  // que fosse).
  const juncaoDemanda = `
    LEFT JOIN projetos p ON p.id = d.projeto_id
    LEFT JOIN usuarios u ON u.id = d.responsavel_id
  `;
  const emAberto = "d.status NOT IN ('CONCLUIDA', 'CANCELADA')";
  const colunas = `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome`;

  const condicaoCriticas = filtroProjeto
    ? `${filtroProjeto} AND d.prioridade = 'CRITICA' AND ${emAberto}`
    : `WHERE d.prioridade = 'CRITICA' AND ${emAberto}`;
  // NULLS LAST joga as demandas sem prazo para o fim; no MySQL isso era
  // "ORDER BY (prazo IS NULL) ASC".
  const criticasEmAberto = await consultar<DemandaDetalhada>(
    `${colunas} FROM demandas d ${juncaoDemanda}
     ${condicaoCriticas}
     ORDER BY d.prazo_finalizacao ASC NULLS LAST`,
    bindsProjeto,
  );

  // Inclui prazos já vencidos (sem limite inferior): uma demanda atrasada é
  // mais urgente que uma que ainda vence dentro da janela - mesma regra do
  // dashboard.js estático (comentário "Inclui as já vencidas").
  //
  // TRUNC(CURRENT_DATE) + :janelaDias substitui DATE_ADD(CURDATE(), INTERVAL ? DAY).
  // TRUNC zera a hora, para que o limite seja o dia inteiro.
  //
  // CURRENT_DATE, e não SYSDATE: SYSDATE é o relógio do servidor do Oracle
  // (UTC no container) e ignora o fuso da sessão. Entre 21h e meia-noite em
  // Brasília ele já estaria no dia seguinte, deslocando a janela em um dia.
  // CURRENT_DATE usa o fuso da sessão, fixado em -03:00 (config/database.ts).
  const limitePrazo = `d.prazo_finalizacao <= TRUNC(CURRENT_DATE) + :janelaDias`;
  const condicaoProximas = filtroProjeto
    ? `${filtroProjeto} AND ${emAberto} AND d.prazo_finalizacao IS NOT NULL AND ${limitePrazo}`
    : `WHERE ${emAberto} AND d.prazo_finalizacao IS NOT NULL AND ${limitePrazo}`;
  const proximasDoPrazo = await consultar<DemandaDetalhada>(
    `${colunas} FROM demandas d ${juncaoDemanda}
     ${condicaoProximas}
     ORDER BY d.prazo_finalizacao ASC`,
    { ...bindsProjeto, janelaDias },
  );

  return {
    total: totalLinha?.total ?? 0,
    porStatus: comZerosParaChavesFaltantes(linhasStatus, Object.values(StatusDemanda)),
    porPrioridade: comZerosParaChavesFaltantes(linhasPrioridade, Object.values(Prioridade)),
    porTipo: comZerosParaChavesFaltantes(linhasTipo, Object.values(TipoDemanda)),
    criticasEmAberto,
    proximasDoPrazo,
  };
}
