/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/authController.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: POST /auth/login (docs/API.md). Única rota, junto com /health,
 *            que não passa pelo middleware de autenticação.
 */

import type { NextFunction, Request, Response } from 'express';
import { textoObrigatorio } from '../middlewares/validacao.js';
import * as authService from '../services/authService.js';

/**
 * POST /auth/login - confere se e-mail e senha vieram no corpo (400 se faltar) e
 * devolve o token e os dados públicos do usuário. Credencial errada vira 401 no
 * authService.
 */
export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const email = textoObrigatorio(req.body?.email, 'email');
    const senha = textoObrigatorio(req.body?.senha, 'senha');

    const resultado = await authService.autenticar(email, senha);
    res.json(resultado);
  } catch (erro) {
    next(erro);
  }
}
