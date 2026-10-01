/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/authController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: POST /auth/login (Reunião 4, Aluno 1). Camada fina de HTTP: lê o
 *            corpo da requisição, valida a presença dos campos e repassa pro
 *            authService - a regra de negócio de verdade mora lá, seguindo o
 *            padrão descrito em backend/src/controllers/README.md.
 */

import type { NextFunction, Request, Response } from 'express';
import { textoObrigatorio } from '../middlewares/validacao.js';
import { autenticar } from '../services/authService.js';

export function login(req: Request, res: Response, next: NextFunction): void {
  try {
    // textoObrigatorio já lança ErroValidacao (400) sozinho se o campo faltar
    // ou vier vazio - não precisa de um "if" manual aqui.
    const email = textoObrigatorio(req.body?.email, 'email');
    const senha = textoObrigatorio(req.body?.senha, 'senha');

    const usuario = autenticar(email, senha);
    res.status(200).json({ usuario });
  } catch (erro) {
    // O tratadorErros global sabe transformar ErroValidacao em 400 e
    // ErroAutenticacao em 401 automaticamente - o controller só repassa.
    next(erro);
  }
}