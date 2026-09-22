/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/middlewares/autenticacao.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Valida o token JWT enviado pelo frontend e disponibiliza o usuário
 *            autenticado em req.usuario. O escopo (2.1) exige que o sistema
 *            possua autenticação e que as funcionalidades dependam do perfil.
 */

import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UsuarioAutenticado } from '../domain/tipos.js';
import { ErroAutenticacao } from '../utils/erros.js';

// O tipo mora em domain/ porque os services também o usam, e a dependência entre
// camadas aponta sempre para baixo (docs/ARQUITETURA.md).
export type { UsuarioAutenticado };

// Acrescenta req.usuario ao tipo Request do Express.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado;
    }
  }
}

export function autenticar(req: Request, _res: Response, next: NextFunction): void {
  const cabecalho = req.header('Authorization');
  if (!cabecalho?.startsWith('Bearer ')) {
    return next(new ErroAutenticacao('Token de acesso não informado.'));
  }

  try {
    const payload = jwt.verify(cabecalho.slice(7), env.jwt.segredo) as UsuarioAutenticado;
    req.usuario = { id: payload.id, nome: payload.nome, perfil: payload.perfil };
    next();
  } catch {
    next(new ErroAutenticacao('Token de acesso inválido ou expirado.'));
  }
}

/**
 * Usuário autenticado da requisição. Os controllers usam esta função em vez de
 * `req.usuario!`: se uma rota protegida for montada sem o middleware autenticar,
 * a falha vira um 401 explicado, e não um erro de "undefined" no meio do service.
 */
export function usuarioDaRequisicao(req: Request): UsuarioAutenticado {
  if (!req.usuario) throw new ErroAutenticacao();
  return req.usuario;
}
