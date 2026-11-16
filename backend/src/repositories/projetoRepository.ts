/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/projetoRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Acesso a `projetos` e ao vínculo `projeto_membros`. É esta última
 *            consulta que sustenta o recorte "apenas os projetos aos quais está
 *            vinculado" dos perfis Líder e Membro (escopo 2.1.2 e 2.1.3),
 *            usada por todo service que precisa aplicar esse filtro.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';

export interface ProjetoResumo {
  id: number;
  nome: string;
}

interface LinhaProjetoResumo extends RowDataPacket {
  id: number;
  nome: string;
}

interface LinhaProjetoId extends RowDataPacket {
  projeto_id: number;
}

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
