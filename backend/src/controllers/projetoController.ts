/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/projetoController.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GET /projetos e GET /projetos/:id/membros (docs/API.md).
 */

import type { NextFunction, Request, Response } from 'express';
import { idObrigatorio } from '../middlewares/validacao.js';
import * as projetoService from '../services/projetoService.js';

/** GET /projetos - projetos que o usuário logado enxerga (todos, para o Administrador). */
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const projetos = await projetoService.listarProjetos(req.usuario!);
    res.json(projetos);
  } catch (erro) {
    next(erro);
  }
}

/**
 * GET /projetos/:id/membros - integrantes do projeto, usados no seletor de responsável
 * do cadastro.
 */
export async function listarMembros(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const projetoId = idObrigatorio(req.params.id, 'id');
    res.json(await projetoService.listarMembros(req.usuario!, projetoId));
  } catch (erro) {
    next(erro);
  }
}
