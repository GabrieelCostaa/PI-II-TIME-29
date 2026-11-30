/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/usuarioController.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GET /usuarios (docs/API.md) - apenas Administrador.
 */

import type { NextFunction, Request, Response } from 'express';
import * as usuarioService from '../services/usuarioService.js';

/**
 * GET /usuarios - lista todos os usuários, sem o hash da senha. Só o Administrador tem
 * acesso (escopo 2.1.1).
 */
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const usuarios = await usuarioService.listarUsuarios(req.usuario!);
    res.json(usuarios);
  } catch (erro) {
    next(erro);
  }
}
