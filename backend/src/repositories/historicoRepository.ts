/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/historicoRepository.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Acesso à tabela `historico_demanda` (escopo 2.2.7).
 *
 *            Tabela SOMENTE-INSERÇÃO: "o histórico de alterações não deverá ser
 *            apagado, mesmo que a demanda seja cancelada". Por isso este arquivo
 *            não tem, nem deve ganhar, função de UPDATE ou DELETE.
 */

import type { PoolConnection } from 'mysql2/promise';
import type { NovoRegistroHistorico } from '../domain/tipos.js';

/**
 * Grava os registros de uma alteração. Exige a conexão da transação em andamento:
 * a mudança na demanda e o registro no histórico entram juntos ou não entram -
 * é o que impede o histórico de ficar incompleto (docs/ARQUITETURA.md, decisão 2).
 */
export async function registrar(
  conexao: PoolConnection,
  demandaId: number,
  usuarioId: number,
  registros: NovoRegistroHistorico[],
): Promise<void> {
  if (registros.length === 0) return;

  // Um único INSERT com várias linhas: `VALUES ?` com uma lista de listas.
  await conexao.query(
    `INSERT INTO historico_demanda (demanda_id, usuario_id, campo, valor_anterior, valor_novo)
     VALUES ?`,
    [registros.map((r) => [demandaId, usuarioId, r.campo, r.valorAnterior, r.valorNovo])],
  );
}
