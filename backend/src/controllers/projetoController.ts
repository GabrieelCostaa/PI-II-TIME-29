/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/projetoController.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GET /projetos (docs/API.md).
 */

import type { NextFunction, Request, Response } from 'express';
import * as projetoService from '../services/projetoService.js';

export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const projetos = await projetoService.listarProjetos(req.usuario!);
    res.json(projetos);
  } catch (erro) {
    next(erro);
  }
}
