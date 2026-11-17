/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/comentarioController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: GET e POST /demandas/:id/comentarios (escopo 2.2.6). Não há rota
 *            para editar nem excluir comentário.
 */

import type { NextFunction, Request, Response } from 'express';
import { idObrigatorio, textoObrigatorio } from '../middlewares/validacao.js';
import * as comentarioService from '../services/comentarioService.js';

const TEXTO_MAX = 2000;

export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = idObrigatorio(req.params.id, 'id');
    res.json(await comentarioService.listarComentarios(req.usuario!, id));
  } catch (erro) {
    next(erro);
  }
}

export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = idObrigatorio(req.params.id, 'id');
    const texto = textoObrigatorio(req.body?.texto, 'texto', TEXTO_MAX);
    res.status(201).json(await comentarioService.comentar(req.usuario!, id, texto));
  } catch (erro) {
    next(erro);
  }
}