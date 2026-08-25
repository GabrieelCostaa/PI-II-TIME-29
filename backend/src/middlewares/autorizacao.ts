/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/middlewares/autorizacao.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Aplica a matriz de permissões de domain/permissoes.ts às rotas.
 *            Deve ser usado sempre DEPOIS do middleware autenticar.
 */

import type { NextFunction, Request, Response } from 'express';
import type { PerfilUsuario } from '../domain/enums.js';
import { type Acao, perfilPode } from '../domain/permissoes.js';
import { ErroAutenticacao, ErroPermissao } from '../utils/erros.js';

/** Exige que o usuário autenticado tenha permissão para a ação informada. */
export function exigirPermissao(acao: Acao) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.usuario) return next(new ErroAutenticacao());
    if (!perfilPode(req.usuario.perfil, acao)) return next(new ErroPermissao());
    next();
  };
}

/** Exige que o usuário autenticado tenha um dos perfis informados. */
export function exigirPerfil(...perfis: PerfilUsuario[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.usuario) return next(new ErroAutenticacao());
    if (!perfis.includes(req.usuario.perfil)) return next(new ErroPermissao());
    next();
  };
}
