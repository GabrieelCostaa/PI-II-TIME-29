/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/historicoRepository.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Coautor: Gabriel Costa (@GabrieelCostaa) - migração do MySQL para o Oracle.
 * Descrição: Leitura da tabela `historico_demanda` (escopo 2.2.7).
 *
 *            Este repositório é SOMENTE LEITURA de propósito: "o histórico de
 *            alterações não deverá ser apagado, mesmo que a demanda seja
 *            cancelada". Os registros são gravados pelos repositórios que
 *            alteram a demanda (demandaRepository.inserir e
 *            demandaGestaoRepository.aplicarAlteracoes), na mesma transação da
 *            alteração, e nenhuma função do sistema atualiza ou remove linhas.
 */

import { consultar } from '../config/database.js';
import type { RegistroHistorico } from '../domain/tipos.js';

/** GET /demandas/:id/historico - do registro mais recente para o mais antigo. */
export async function listarPorDemanda(demandaId: number): Promise<RegistroHistorico[]> {
  // As colunas voltam convertidas para camelCase por config/database.ts, então
  // usuario_nome chega como usuarioNome e o resultado já casa com o tipo.
  return consultar<RegistroHistorico>(
    `SELECT h.id, h.demanda_id, h.usuario_id, u.nome AS usuario_nome,
            h.campo, h.valor_anterior, h.valor_novo, h.criado_em
     FROM historico_demanda h
     JOIN usuarios u ON u.id = h.usuario_id
     WHERE h.demanda_id = :1
     ORDER BY h.criado_em DESC, h.id DESC`,
    [demandaId],
  );
}
