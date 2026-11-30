/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/usuarioRepository.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Gabriel Costa (@GabrieelCostaa) - migração do MySQL para o Oracle.
 * Descrição: Acesso à tabela `usuarios`. Duas necessidades: o login precisa do
 *            hash da senha (buscarPorEmail); o seletor de responsável e a rota
 *            GET /usuarios (docs/API.md) precisam da lista sem o hash
 *            (listarTodos) - nunca devolvemos senha_hash para fora do login.
 */

import { consultar, consultarUm } from '../config/database.js';
import type { PerfilUsuario } from '../domain/enums.js';

/**
 * Usuário com o hash da senha. Usado SOMENTE no login (authService) - nunca é
 * devolvido pela API.
 */
export interface UsuarioComSenha {
  id: number;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: PerfilUsuario;
  ativo: boolean;
}

/** Usuário sem dados sensíveis, para listagens e seletores. */
export interface UsuarioResumo {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

/** Como a linha chega do banco: `ativo` é NUMBER(1), 0 ou 1. */
interface LinhaUsuarioComSenha extends Omit<UsuarioComSenha, 'ativo'> {
  ativo: number;
}

/**
 * Usado só pelo login - é a única consulta que lê senha_hash.
 *
 * A comparação ignora maiúsculas e minúsculas ("Admin@Time29.com" entra como
 * "admin@time29.com"). No MySQL isso era o comportamento padrão da coluna; no
 * Oracle a comparação com = diferencia, por isso o LOWER dos dois lados.
 */
export async function buscarPorEmail(email: string): Promise<UsuarioComSenha | null> {
  const linha = await consultarUm<LinhaUsuarioComSenha>(
    `SELECT id, nome, email, senha_hash, perfil, ativo
       FROM usuarios WHERE LOWER(email) = LOWER(:1) FETCH FIRST 1 ROWS ONLY`,
    [email],
  );
  if (!linha) return null;
  // O Oracle não tem BOOLEAN nas versões anteriores à 23, e o projeto grava
  // NUMBER(1): a conversão para boolean acontece aqui, na borda do banco.
  return { ...linha, ativo: Boolean(linha.ativo) };
}

/** GET /usuarios (docs/API.md) - usado para preencher o seletor de responsável. */
export async function listarTodos(): Promise<UsuarioResumo[]> {
  return consultar<UsuarioResumo>(
    'SELECT id, nome, perfil FROM usuarios WHERE ativo = 1 ORDER BY nome',
  );
}
