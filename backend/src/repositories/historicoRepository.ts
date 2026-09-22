/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/historicoRepository.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Acesso à tabela `historico_demanda` (escopo 2.2.7).
 *
 *            Tabela SOMENTE-INSERÇÃO: "o histórico de alterações não deverá ser
 *            apagado, mesmo que a demanda seja cancelada". Por isso este arquivo
 *            não tem, nem deve ganhar, função de UPDATE ou DELETE.
 */

import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { CampoHistorico } from '../domain/enums.js';
import type { NovoRegistroHistorico, RegistroHistorico } from '../domain/tipos.js';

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

/**
 * Histórico da demanda, do mais recente para o mais antigo. O id desempata os
 * registros gravados no mesmo segundo - uma edição que muda três campos grava
 * três linhas de uma vez.
 */
export async function listarDaDemanda(demandaId: number): Promise<RegistroHistorico[]> {
  const [linhas] = await pool.query<LinhaHistorico[]>(
    `SELECT h.id, h.demanda_id, h.usuario_id, u.nome AS usuario_nome, h.campo,
            h.valor_anterior, h.valor_novo, h.criado_em
       FROM historico_demanda h
       JOIN usuarios u ON u.id = h.usuario_id
      WHERE h.demanda_id = ?
      ORDER BY h.criado_em DESC, h.id DESC`,
    [demandaId],
  );
  return linhas.map((l) => ({
    id: l.id,
    demandaId: l.demanda_id,
    usuarioId: l.usuario_id,
    usuarioNome: l.usuario_nome,
    campo: l.campo,
    valorAnterior: l.valor_anterior,
    valorNovo: l.valor_novo,
    criadoEm: l.criado_em,
  }));
}
