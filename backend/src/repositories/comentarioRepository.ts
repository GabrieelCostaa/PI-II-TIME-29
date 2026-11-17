/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/comentarioRepository.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Acesso à tabela `comentarios` (escopo 2.2.6). Todo comentário é
 *            gravado vinculado a uma demanda e a um usuário, e a data/hora vem
 *            do próprio banco (DEFAULT CURRENT_TIMESTAMP), nunca do cliente.
 *            Comentários não podem ser editados nem excluídos: por isso este
 *            repositório só tem leitura e inserção.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { Comentario } from '../domain/tipos.js';

interface LinhaComentario extends RowDataPacket {
  id: number;
  demanda_id: number;
  usuario_id: number;
  usuario_nome: string;
  texto: string;
  criado_em: string;
}

function paraComentario(linha: LinhaComentario): Comentario {
  return {
    id: linha.id,
    demandaId: linha.demanda_id,
    usuarioId: linha.usuario_id,
    usuarioNome: linha.usuario_nome,
    texto: linha.texto,
    criadoEm: linha.criado_em,
  };
}

const SELECT_COMENTARIO = `SELECT c.id, c.demanda_id, c.usuario_id, u.nome AS usuario_nome, c.texto, c.criado_em
     FROM comentarios c
     JOIN usuarios u ON u.id = c.usuario_id`;

/** GET /demandas/:id/comentarios - do mais antigo para o mais recente. */
export async function listarPorDemanda(demandaId: number): Promise<Comentario[]> {
  const [linhas] = await pool.execute<LinhaComentario[]>(
    `${SELECT_COMENTARIO} WHERE c.demanda_id = ? ORDER BY c.criado_em ASC, c.id ASC`,
    [demandaId],
  );
  return linhas.map(paraComentario);
}

/** POST /demandas/:id/comentarios - grava e devolve o comentário já com autor e data. */
export async function inserir(
  demandaId: number,
  usuarioId: number,
  texto: string,
): Promise<Comentario> {
  const [resultado] = await pool.execute<ResultSetHeader>(
    'INSERT INTO comentarios (demanda_id, usuario_id, texto) VALUES (?, ?, ?)',
    [demandaId, usuarioId, texto],
  );

  const [linhas] = await pool.execute<LinhaComentario[]>(`${SELECT_COMENTARIO} WHERE c.id = ?`, [
    resultado.insertId,
  ]);
  const linha = linhas[0];
  if (!linha) throw new Error('Comentário criado não pôde ser lido de volta.');
  return paraComentario(linha);
}