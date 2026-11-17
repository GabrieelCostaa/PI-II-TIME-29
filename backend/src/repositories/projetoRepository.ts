/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/projetoRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Acesso a `projetos` e ao vínculo `projeto_membros`. É esta última
 *            consulta que sustenta o recorte "apenas os projetos aos quais está
 *            vinculado" dos perfis Líder e Membro (escopo 2.1.2 e 2.1.3),
 *            usada por todo service que precisa aplicar esse filtro. Também
 *            responde quem pode ser responsável por uma demanda: só quem está
 *            vinculado ao projeto dela.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { PerfilUsuario } from '../domain/enums.js';

export interface ProjetoResumo {
  id: number;
  nome: string;
}

/** Usuário vinculado a um projeto - candidato a responsável pelas demandas dele. */
export interface MembroDoProjeto {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

interface LinhaProjetoResumo extends RowDataPacket {
  id: number;
  nome: string;
}

interface LinhaProjetoId extends RowDataPacket {
  projeto_id: number;
}

interface LinhaMembro extends RowDataPacket {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

const SELECT_MEMBRO = `SELECT u.id, u.nome, u.perfil
     FROM projeto_membros pm
     JOIN usuarios u ON u.id = pm.usuario_id
     WHERE pm.projeto_id = ? AND u.ativo = TRUE`;

/** GET /projetos para o Administrador (docs/API.md). */
export async function listarTodos(): Promise<ProjetoResumo[]> {
  const [linhas] = await pool.execute<LinhaProjetoResumo[]>(
    'SELECT id, nome FROM projetos WHERE ativo = TRUE ORDER BY nome',
  );
  return linhas;
}

/** GET /projetos para Líder/Membro: só os projetos aos quais estão vinculados. */
export async function listarVinculadosAoUsuario(usuarioId: number): Promise<ProjetoResumo[]> {
  const [linhas] = await pool.execute<LinhaProjetoResumo[]>(
    `SELECT p.id, p.nome
     FROM projetos p
     JOIN projeto_membros pm ON pm.projeto_id = p.id
     WHERE pm.usuario_id = ? AND p.ativo = TRUE
     ORDER BY p.nome`,
    [usuarioId],
  );
  return linhas;
}

/**
 * Ids dos projetos aos quais o usuário está vinculado - é o filtro reaproveitado
 * por demandaRepository e dashboardRepository para escopar Líder/Membro.
 */
export async function listarIdsVinculadosAoUsuario(usuarioId: number): Promise<number[]> {
  const [linhas] = await pool.execute<LinhaProjetoId[]>(
    'SELECT projeto_id FROM projeto_membros WHERE usuario_id = ?',
    [usuarioId],
  );
  return linhas.map((linha) => linha.projeto_id);
}

/** GET /projetos/:id/membros - usuários ativos vinculados ao projeto. */
export async function listarMembros(projetoId: number): Promise<MembroDoProjeto[]> {
  const [linhas] = await pool.execute<LinhaMembro[]>(`${SELECT_MEMBRO} ORDER BY u.nome`, [
    projetoId,
  ]);
  return linhas;
}

/**
 * O usuário, se estiver ativo e vinculado ao projeto; senão null. É a regra de
 * quem pode ser responsável por uma demanda: um Membro só enxerga demandas dos
 * projetos aos quais está vinculado (2.1.3), então atribuir uma demanda a quem
 * está fora do projeto criaria uma demanda que o próprio responsável não vê.
 */
export async function buscarMembro(
  projetoId: number,
  usuarioId: number,
): Promise<MembroDoProjeto | null> {
  const [linhas] = await pool.execute<LinhaMembro[]>(`${SELECT_MEMBRO} AND u.id = ? LIMIT 1`, [
    projetoId,
    usuarioId,
  ]);
  return linhas[0] ?? null;
}
