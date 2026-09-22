/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/authService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Autenticação por e-mail e senha (escopo 2.1). Confere a senha contra
 *            o hash bcrypt do banco e, se estiver correta, emite o token JWT que o
 *            frontend reenvia em todas as requisições seguintes.
 */

import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UsuarioAutenticado } from '../domain/tipos.js';
import * as usuarioRepository from '../repositories/usuarioRepository.js';
import { ErroAutenticacao } from '../utils/erros.js';

export interface ResultadoLogin {
  token: string;
  usuario: UsuarioAutenticado;
}

/**
 * Hash de uma senha aleatória, usado quando o e-mail não existe. Comparar a senha
 * contra ele faz o login levar o mesmo tempo nos dois casos - sem isso, a resposta
 * mais rápida para e-mails inexistentes denunciaria quais e-mails estão cadastrados.
 */
const HASH_FICTICIO = bcrypt.hashSync(randomUUID(), 10);

/**
 * Uma única mensagem para e-mail inexistente, senha errada e usuário inativo: dizer
 * qual dos três aconteceu ajudaria quem tenta adivinhar credenciais.
 */
const CREDENCIAIS_INVALIDAS = 'E-mail ou senha inválidos.';

export async function login(email: string, senha: string): Promise<ResultadoLogin> {
  const credenciais = await usuarioRepository.buscarCredenciais(email);
  const senhaConfere = await bcrypt.compare(senha, credenciais?.senhaHash ?? HASH_FICTICIO);

  if (!credenciais || !senhaConfere || !credenciais.usuario.ativo) {
    throw new ErroAutenticacao(CREDENCIAIS_INVALIDAS);
  }

  const { id, nome, perfil } = credenciais.usuario;
  const usuario: UsuarioAutenticado = { id, nome, perfil };

  const token = jwt.sign(usuario, env.jwt.segredo, {
    // A tipagem do jsonwebtoken exige um formato literal como '8h'; o valor vem do
    // .env como texto comum, por isso a conversão explícita.
    expiresIn: env.jwt.expiraEm as jwt.SignOptions['expiresIn'],
  });

  return { token, usuario };
}
