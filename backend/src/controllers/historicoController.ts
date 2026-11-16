/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/historicoController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: GET /demandas/:id/historico (escopo 2.2.7). Somente leitura.
 */

import type { NextFunction, Request, Response } from 'express';
import { idObrigatorio } from '../middlewares/validacao.js';
import * as historicoService from '../services/historicoService.js';

export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = idObrigatorio(req.params.id, 'id');
    res.json(await historicoService.listarHistorico(req.usuario!, id));
  } catch (erro) {
    next(erro);
  }
}