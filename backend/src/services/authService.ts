/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/authService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Autenticação (escopo 2.1). Confere e-mail e senha contra o hash
 *            bcrypt gravado em database/seed.sql e emite o token JWT que as
 *            demais rotas exigem no cabeçalho Authorization.
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as usuarioRepository from '../repositories/usuarioRepository.js';
import { ErroAutenticacao } from '../utils/erros.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';

/**
 * O que o login devolve: o token para as próximas requisições e os dados públicos do
 * usuário.
 */
export interface ResultadoLogin {
  token: string;
  usuario: UsuarioAutenticado;
}

/**
 * A mesma mensagem serve para "e-mail não existe" e "senha errada" - nunca
 * revela qual dos dois falhou, para não ajudar quem está tentando adivinhar
 * e-mails cadastrados.
 */
const MENSAGEM_CREDENCIAIS_INVALIDAS = 'E-mail ou senha inválidos.';

/**
 * Confere e-mail e senha (comparando com o hash bcrypt guardado no banco) e, se
 * estiverem certos e o usuário estiver ativo, gera o token JWT.
 */
export async function autenticar(email: string, senha: string): Promise<ResultadoLogin> {
  const usuario = await usuarioRepository.buscarPorEmail(email);
  if (!usuario || !usuario.ativo) {
    throw new ErroAutenticacao(MENSAGEM_CREDENCIAIS_INVALIDAS);
  }

  const senhaConfere = await bcrypt.compare(senha, usuario.senhaHash);
  if (!senhaConfere) {
    throw new ErroAutenticacao(MENSAGEM_CREDENCIAIS_INVALIDAS);
  }

  const usuarioAutenticado: UsuarioAutenticado = {
    id: usuario.id,
    nome: usuario.nome,
    perfil: usuario.perfil,
  };
  const token = jwt.sign(usuarioAutenticado, env.jwt.segredo, {
    // env.jwt.expiraEm já foi validado como string não vazia por config/env.ts;
    // o cast é só para a assinatura de SignOptions.expiresIn do @types/jsonwebtoken,
    // que exige um literal de string com unidade de tempo em vez de `string` puro.
    expiresIn: env.jwt.expiraEm as jwt.SignOptions['expiresIn'],
  });

  return { token, usuario: usuarioAutenticado };
}
