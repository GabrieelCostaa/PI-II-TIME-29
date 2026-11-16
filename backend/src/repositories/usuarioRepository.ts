/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/usuarioRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Acesso à tabela `usuarios`. Duas necessidades: o login precisa do
 *            hash da senha (buscarPorEmail); o seletor de responsável e a rota
 *            GET /usuarios (docs/API.md) precisam da lista sem o hash
 *            (listarTodos) - nunca devolvemos senha_hash para fora do login.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { PerfilUsuario } from '../domain/enums.js';

export interface UsuarioComSenha {
  id: number;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: PerfilUsuario;
  ativo: boolean;
}

export interface UsuarioResumo {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

interface LinhaUsuarioComSenha extends RowDataPacket {
  id: number;
  nome: string;
  email: string;
  senha_hash: string;
  perfil: PerfilUsuario;
  ativo: number;
}

interface LinhaUsuarioResumo extends RowDataPacket {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

/** Usado só pelo login - é a única consulta que lê senha_hash. */
export async function buscarPorEmail(email: string): Promise<UsuarioComSenha | null> {
  const [linhas] = await pool.execute<LinhaUsuarioComSenha[]>(
    'SELECT id, nome, email, senha_hash, perfil, ativo FROM usuarios WHERE email = ? LIMIT 1',
    [email],
  );
  const linha = linhas[0];
  if (!linha) return null;
  return {
    id: linha.id,
    nome: linha.nome,
    email: linha.email,
    senhaHash: linha.senha_hash,
    perfil: linha.perfil,
    ativo: Boolean(linha.ativo),
  };
}

/** GET /usuarios (docs/API.md) - usado para preencher o seletor de responsável. */
export async function listarTodos(): Promise<UsuarioResumo[]> {
  const [linhas] = await pool.execute<LinhaUsuarioResumo[]>(
    'SELECT id, nome, perfil FROM usuarios WHERE ativo = TRUE ORDER BY nome',
  );
  return linhas;
}
