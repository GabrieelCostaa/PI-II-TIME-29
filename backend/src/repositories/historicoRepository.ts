/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/historicoRepository.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Leitura da tabela `historico_demanda` (escopo 2.2.7).
 *
 *            Este repositório é SOMENTE LEITURA de propósito: "o histórico de
 *            alterações não deverá ser apagado, mesmo que a demanda seja
 *            cancelada". Os registros são gravados pelos repositórios que
 *            alteram a demanda (demandaRepository.inserir e
 *            demandaGestaoRepository.aplicarAlteracoes), na mesma transação da
 *            alteração, e nenhuma função do sistema atualiza ou remove linhas.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { CampoHistorico } from '../domain/enums.js';
import type { RegistroHistorico } from '../domain/tipos.js';

interface LinhaHistorico extends RowDataPacket {
  id: number;
  demanda_id: number;
  usuario_id: number;
  usuario_nome: string;
  campo: CampoHistorico;
  valor_anterior: string | null;
  valor_novo: string | null;
  criado_em: string;
}

/** GET /demandas/:id/historico - do registro mais recente para o mais antigo. */
export async function listarPorDemanda(demandaId: number): Promise<RegistroHistorico[]> {
  const [linhas] = await pool.execute<LinhaHistorico[]>(
    `SELECT h.id, h.demanda_id, h.usuario_id, u.nome AS usuario_nome,
            h.campo, h.valor_anterior, h.valor_novo, h.criado_em
     FROM historico_demanda h
     JOIN usuarios u ON u.id = h.usuario_id
     WHERE h.demanda_id = ?
     ORDER BY h.criado_em DESC, h.id DESC`,
    [demandaId],
  );

  return linhas.map((linha) => ({
    id: linha.id,
    demandaId: linha.demanda_id,
    usuarioId: linha.usuario_id,
    usuarioNome: linha.usuario_nome,
    campo: linha.campo,
    valorAnterior: linha.valor_anterior,
    valorNovo: linha.valor_novo,
    criadoEm: linha.criado_em,
  }));
}