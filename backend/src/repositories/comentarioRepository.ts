/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/comentarioRepository.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Acesso à tabela `comentarios` (escopo 2.2.6). Todo comentário é
 *            vinculado a uma demanda e a um usuário, e guarda a data e o horário
 *            em que foi registrado - a coluna criado_em é preenchida pelo próprio
 *            banco (DEFAULT CURRENT_TIMESTAMP), nunca pelo cliente.
 *
 *            Comentários não são editados nem excluídos: não há UPDATE nem DELETE.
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

const SELECT_COMENTARIO = `
  SELECT c.id, c.demanda_id, c.usuario_id, u.nome AS usuario_nome, c.texto, c.criado_em
    FROM comentarios c
    JOIN usuarios u ON u.id = c.usuario_id`;

function paraComentario(l: LinhaComentario): Comentario {
  return {
    id: l.id,
    demandaId: l.demanda_id,
    usuarioId: l.usuario_id,
    usuarioNome: l.usuario_nome,
    texto: l.texto,
    criadoEm: l.criado_em,
  };
}

/**
 * Comentários da demanda na ordem em que foram feitos, como uma conversa. O id
 * desempata comentários gravados no mesmo segundo.
 */
export async function listarDaDemanda(demandaId: number): Promise<Comentario[]> {
  const [linhas] = await pool.query<LinhaComentario[]>(
    `${SELECT_COMENTARIO} WHERE c.demanda_id = ? ORDER BY c.criado_em, c.id`,
    [demandaId],
  );
  return linhas.map(paraComentario);
}

export async function buscarPorId(id: number): Promise<Comentario | null> {
  const [linhas] = await pool.query<LinhaComentario[]>(`${SELECT_COMENTARIO} WHERE c.id = ?`, [id]);
  const linha = linhas[0];
  return linha ? paraComentario(linha) : null;
}

export async function inserir(demandaId: number, usuarioId: number, texto: string): Promise<number> {
  const [resultado] = await pool.query<ResultSetHeader>(
    'INSERT INTO comentarios (demanda_id, usuario_id, texto) VALUES (?, ?, ?)',
    [demandaId, usuarioId, texto],
  );
  return resultado.insertId;
}
