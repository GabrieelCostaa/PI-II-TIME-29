/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/authController.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: POST /api/auth/login. Valida o formato da entrada e repassa ao
 *            authService, que é quem confere as credenciais.
 *
 *            Os controllers deste projeto são funções async sem try/catch: o
 *            Express 5 encaminha sozinho qualquer erro lançado para o
 *            middleware tratadorErros.
 */

import type { Request, Response } from 'express';
import { textoObrigatorio } from '../middlewares/validacao.js';
import * as authService from '../services/authService.js';
import { ErroValidacao } from '../utils/erros.js';

export async function login(req: Request, res: Response): Promise<void> {
  const corpo = req.body ?? {};

  // E-mail em minúsculas: "Admin@Time29.com" e "admin@time29.com" são a mesma pessoa.
  const email = textoObrigatorio(corpo.email, 'email', 160).toLowerCase();

  // A senha NÃO passa por trim(): espaços fazem parte dela.
  const senha: unknown = corpo.senha;
  if (typeof senha !== 'string' || senha === '') {
    throw new ErroValidacao('O campo "senha" é obrigatório.');
  }

  res.json(await authService.login(email, senha));
}
