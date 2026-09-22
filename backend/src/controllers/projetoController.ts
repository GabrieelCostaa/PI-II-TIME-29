/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/projetoController.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de leitura de projetos. O recorte por perfil (quem vê quais
 *            projetos) é decidido no projetoService, não aqui.
 */

import type { Request, Response } from 'express';
import { usuarioDaRequisicao } from '../middlewares/autenticacao.js';
import { idObrigatorio } from '../middlewares/validacao.js';
import * as projetoService from '../services/projetoService.js';

/** GET /api/projetos */
export async function listar(req: Request, res: Response): Promise<void> {
  res.json(await projetoService.listarVisiveis(usuarioDaRequisicao(req)));
}

/** GET /api/projetos/:id/membros - candidatos a responsável de uma demanda. */
export async function listarMembros(req: Request, res: Response): Promise<void> {
  const projetoId = idObrigatorio(req.params.id, 'id');
  res.json(await projetoService.listarMembros(usuarioDaRequisicao(req), projetoId));
}
