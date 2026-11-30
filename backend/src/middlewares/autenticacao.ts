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
import type { PerfilUsuario } from '../domain/enums.js';
import { ErroAutenticacao } from '../utils/erros.js';

/** Dados do usuário que viajam dentro do token JWT e ficam disponíveis em req.usuario. */
export interface UsuarioAutenticado {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

// Acrescenta req.usuario ao tipo Request do Express.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado;
    }
  }
}

/**
 * Middleware que exige o token "Bearer" no cabeçalho Authorization. Se for válido,
 * guarda o usuário em req.usuario e segue; se faltar, estiver adulterado ou expirado,
 * responde 401.
 */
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
