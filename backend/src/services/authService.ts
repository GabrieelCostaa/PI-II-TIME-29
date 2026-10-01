/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/authService.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Regra de negócio do login (Reunião 4, Aluno 1 - POST
 *            /auth/login). Confere e-mail e senha contra os dados de teste em
 *            memória e devolve o usuário autenticado, sem a senha.
 *
 *            NÃO emite token nesta etapa. A Reunião 4 pede só "retornar os
 *            dados do usuário e seu perfil, sem devolver a senha" - emitir e
 *            validar um token (JWT) é parte do controle de permissões por
 *            perfil, e a própria Reunião 4 (seção 5) diz explicitamente que
 *            isso NÃO é exigido ainda, fica para as próximas etapas.
 */

import { usuariosTeste } from '../dados/usuariosTeste.js';
import { ErroAutenticacao } from '../utils/erros.js';
import { removerSenha } from './usuarioService.js';
import type { Usuario } from '../domain/tipos.js';

/**
 * Confere e-mail e senha contra os usuários de teste.
 * @throws ErroAutenticacao (401) se o e-mail não existir ou a senha não bater.
 */
export function autenticar(email: string, senha: string): Usuario {
  const usuario = usuariosTeste.find((candidato) => candidato.email === email);

  // Mesma mensagem tanto para "e-mail não cadastrado" quanto para "senha
  // errada" - contar qual dos dois está errado ajudaria alguém tentando
  // adivinhar credenciais de outra pessoa a descobrir, por tentativa, quais
  // e-mails existem de verdade no sistema.
  if (!usuario || usuario.senha !== senha) {
    throw new ErroAutenticacao('E-mail ou senha inválidos.');
  }

  return removerSenha(usuario);
}