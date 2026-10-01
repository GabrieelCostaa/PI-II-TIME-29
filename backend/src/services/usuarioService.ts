/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/usuarioService.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Regras de negócio de usuários (Reunião 4, Aluno 1 - GET
 *            /usuarios). Nesta etapa os dados vêm de dados/usuariosTeste.ts,
 *            em memória - quando o banco de dados entrar (próximas etapas),
 *            só a origem dos dados muda (viraria um usuarioRepository.ts
 *            consultando o MySQL); esta camada de service continua igual, e é
 *            justamente pra isso que a arquitetura em camadas serve.
 *
 *            Sem controle de permissão por perfil nesta etapa - a Reunião 4
 *            (seção 5) diz explicitamente que isso fica pra depois.
 */

import { usuariosTeste, type UsuarioTeste } from '../dados/usuariosTeste.js';
import type { Usuario } from '../domain/tipos.js';

/**
 * Remove a senha de um usuário de teste antes de qualquer dado sair do
 * backend. Usada tanto pela listagem quanto pelo login (authService.ts).
 */
export function removerSenha(usuario: UsuarioTeste): Usuario {
  const { senha: _senha, ...usuarioSemSenha } = usuario;
  return usuarioSemSenha;
}

/** GET /usuarios - lista os usuários pré-cadastrados, sem expor a senha. */
export function listarUsuarios(): Usuario[] {
  return usuariosTeste.map(removerSenha);
}