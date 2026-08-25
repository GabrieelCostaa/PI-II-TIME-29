/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/domain/transicoes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Máquina de estados do ciclo de vida da demanda (escopo, seção 2.2.4).
 *            Este arquivo é o ÚNICO lugar do sistema que decide se uma mudança de
 *            status é permitida. Nenhum controller ou repositório deve replicar
 *            estas regras.
 */

import { PerfilUsuario, StatusDemanda, ROTULOS_STATUS } from './enums.js';

/**
 * Transições válidas do fluxo, conforme o escopo:
 *   Aberta        -> Em andamento
 *   Em andamento  -> Em revisão
 *   Em revisão    -> Concluída
 *   Em revisão    -> Em andamento
 *   Qualquer      -> Cancelada
 *
 * Duas proibições explícitas do documento estão embutidas nesta tabela:
 *   1. "Uma demanda não deverá ser concluída diretamente a partir do status
 *      Em andamento" - por isso CONCLUIDA não aparece na lista de EM_ANDAMENTO.
 *   2. "Não deverá ser permitido que uma demanda retorne do status Em andamento
 *      para Aberta" - por isso ABERTA não aparece na lista de EM_ANDAMENTO.
 *
 * O cancelamento pode ocorrer a qualquer momento "desde que a demanda ainda não
 * esteja concluída" - por isso CONCLUIDA e CANCELADA são estados terminais.
 */
export const TRANSICOES_PERMITIDAS: Record<StatusDemanda, readonly StatusDemanda[]> = {
  ABERTA: ['EM_ANDAMENTO', 'CANCELADA'],
  EM_ANDAMENTO: ['EM_REVISAO', 'CANCELADA'],
  EM_REVISAO: ['CONCLUIDA', 'EM_ANDAMENTO', 'CANCELADA'],
  CONCLUIDA: [],
  CANCELADA: [],
};

/**
 * Transições que o Membro da Equipe pode executar (escopo, seção 2.2.4):
 * "O Membro da Equipe poderá realizar apenas as transições de Aberta para Em
 *  andamento e de Em andamento para Em revisão."
 * As demais cabem ao Líder de Projeto ou ao Administrador.
 */
const TRANSICOES_DO_MEMBRO: ReadonlyArray<[StatusDemanda, StatusDemanda]> = [
  ['ABERTA', 'EM_ANDAMENTO'],
  ['EM_ANDAMENTO', 'EM_REVISAO'],
];

/** Verifica se a transição existe no fluxo, ignorando o perfil de quem a executa. */
export function transicaoEhValida(de: StatusDemanda, para: StatusDemanda): boolean {
  return TRANSICOES_PERMITIDAS[de].includes(para);
}

/** Verifica se o perfil informado tem autorização para executar a transição. */
export function perfilPodeTransicionar(
  perfil: PerfilUsuario,
  de: StatusDemanda,
  para: StatusDemanda,
): boolean {
  if (perfil === PerfilUsuario.MEMBRO_EQUIPE) {
    return TRANSICOES_DO_MEMBRO.some(([origem, destino]) => origem === de && destino === para);
  }
  // Administrador e Líder de Projeto podem executar qualquer transição do fluxo.
  return transicaoEhValida(de, para);
}

/**
 * Mensagem de erro explicando por que a transição foi recusada. Fica junto das
 * regras para que a explicação nunca fique defasada em relação a elas.
 */
export function motivoTransicaoInvalida(de: StatusDemanda, para: StatusDemanda): string {
  if (de === para) {
    return `A demanda já está com o status ${ROTULOS_STATUS[de]}.`;
  }
  if (de === 'CONCLUIDA') {
    return 'Uma demanda concluída não pode mudar de status, nem mesmo ser cancelada.';
  }
  if (de === 'CANCELADA') {
    return 'Uma demanda cancelada não pode mudar de status.';
  }
  if (de === 'EM_ANDAMENTO' && para === 'CONCLUIDA') {
    return 'A demanda precisa passar por Em revisão antes de ser concluída.';
  }
  if (de === 'EM_ANDAMENTO' && para === 'ABERTA') {
    return 'A demanda não pode retornar de Em andamento para Aberta.';
  }
  const destinos = TRANSICOES_PERMITIDAS[de].map((s) => ROTULOS_STATUS[s]).join(', ');
  return `Transição inválida: de ${ROTULOS_STATUS[de]} só é possível ir para ${destinos || 'nenhum status'}.`;
}
