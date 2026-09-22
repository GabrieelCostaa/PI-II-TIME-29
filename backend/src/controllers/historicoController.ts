/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/historicoController.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: GET /api/demandas/:id/historico (escopo 2.2.7). Somente leitura.
 */

import type { Request, Response } from 'express';
import { usuarioDaRequisicao } from '../middlewares/autenticacao.js';
import { idObrigatorio } from '../middlewares/validacao.js';
import * as historicoService from '../services/historicoService.js';

export async function listar(req: Request, res: Response): Promise<void> {
  const demandaId = idObrigatorio(req.params.id, 'id');
  res.json(await historicoService.listar(usuarioDaRequisicao(req), demandaId));
}
