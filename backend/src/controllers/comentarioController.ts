/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/comentarioController.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: GET e POST /api/demandas/:id/comentarios (escopo 2.2.6).
 */

import type { Request, Response } from 'express';
import { usuarioDaRequisicao } from '../middlewares/autenticacao.js';
import { idObrigatorio, textoObrigatorio } from '../middlewares/validacao.js';
import * as comentarioService from '../services/comentarioService.js';

/** Tamanho máximo de um comentário - generoso para uma explicação técnica. */
const TAMANHO_COMENTARIO = 2000;

export async function listar(req: Request, res: Response): Promise<void> {
  const demandaId = idObrigatorio(req.params.id, 'id');
  res.json(await comentarioService.listar(usuarioDaRequisicao(req), demandaId));
}

export async function comentar(req: Request, res: Response): Promise<void> {
  const demandaId = idObrigatorio(req.params.id, 'id');
  const corpo = (req.body ?? {}) as Record<string, unknown>;
  const texto = textoObrigatorio(corpo.texto, 'texto', TAMANHO_COMENTARIO);

  res.status(201).json(await comentarioService.comentar(usuarioDaRequisicao(req), demandaId, texto));
}
