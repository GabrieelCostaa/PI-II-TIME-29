/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/comentarioController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: GET e POST /demandas/:id/comentarios (escopo 2.2.6). Não há rota
 *            para editar nem excluir comentário.
 */

import type { NextFunction, Request, Response } from 'express';
import { idObrigatorio, textoObrigatorio } from '../middlewares/validacao.js';
import * as comentarioService from '../services/comentarioService.js';

/** Tamanho máximo de um comentário (a coluna `texto` é TEXT; o limite evita abuso). */
const TEXTO_MAX = 2000;

/**
 * GET /demandas/:id/comentarios
 * Lista os comentários da demanda, do mais antigo ao mais recente. O service
 * confere se o usuário enxerga o projeto (403) e se a demanda existe (404).
 */
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = idObrigatorio(req.params.id, 'id');
    res.json(await comentarioService.listarComentarios(req.usuario!, id));
  } catch (erro) {
    next(erro);
  }
}

/**
 * POST /demandas/:id/comentarios  { texto }
 * Cria o comentário. Autor e data/hora vêm do servidor (token + banco), nunca
 * do corpo da requisição. Responde 201 com o comentário criado.
 */
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = idObrigatorio(req.params.id, 'id');
    const texto = textoObrigatorio(req.body?.texto, 'texto', TEXTO_MAX);
    res.status(201).json(await comentarioService.comentar(req.usuario!, id, texto));
  } catch (erro) {
    next(erro);
  }
}