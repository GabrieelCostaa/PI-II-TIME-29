/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/usuarioRepository.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Acesso à tabela `usuarios`. Os usuários são previamente inseridos no
 *            banco (escopo 2.1), por isso aqui só há leitura.
 *
 *            O hash da senha só sai desta camada por buscarCredenciais(), usada
 *            exclusivamente no login. Todas as outras consultas deixam a coluna
 *            senha_hash de fora do SELECT - assim ela não tem como vazar numa
 *            resposta da API por descuido.
 */

import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { PerfilUsuario } from '../domain/enums.js';
import type { Usuario } from '../domain/tipos.js';

interface LinhaUsuario extends RowDataPacket {
  id: number;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  ativo: number;       // BOOLEAN no MySQL é TINYINT(1): chega como 0 ou 1
  criado_em: string;
}

interface LinhaCredenciais extends LinhaUsuario {
  senha_hash: string;
}

const COLUNAS = 'id, nome, email, perfil, ativo, criado_em';

/** Converte a linha do banco (snake_case) para o tipo do domínio (camelCase). */
function paraUsuario(linha: LinhaUsuario): Usuario {
  return {
    id: linha.id,
    nome: linha.nome,
    email: linha.email,
    perfil: linha.perfil,
    ativo: Boolean(linha.ativo),
    criadoEm: linha.criado_em,
  };
}

/** Usuário e hash da senha, para conferência no login. */
export async function buscarCredenciais(
  email: string,
): Promise<{ usuario: Usuario; senhaHash: string } | null> {
  const [linhas] = await pool.query<LinhaCredenciais[]>(
    `SELECT ${COLUNAS}, senha_hash FROM usuarios WHERE email = ?`,
    [email],
  );
  const linha = linhas[0];
  return linha ? { usuario: paraUsuario(linha), senhaHash: linha.senha_hash } : null;
}

export async function buscarPorId(id: number): Promise<Usuario | null> {
  const [linhas] = await pool.query<LinhaUsuario[]>(
    `SELECT ${COLUNAS} FROM usuarios WHERE id = ?`,
    [id],
  );
  const linha = linhas[0];
  return linha ? paraUsuario(linha) : null;
}

/** Todos os usuários do sistema - permissão exclusiva do Administrador (2.1.1). */
export async function listarTodos(): Promise<Usuario[]> {
  const [linhas] = await pool.query<LinhaUsuario[]>(
    `SELECT ${COLUNAS} FROM usuarios ORDER BY nome`,
  );
  return linhas.map(paraUsuario);
}
