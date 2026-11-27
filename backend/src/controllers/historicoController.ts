/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/historicoController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: GET /demandas/:id/historico (escopo 2.2.7). Somente leitura.
 */

import type { NextFunction, Request, Response } from 'express';
import { idObrigatorio } from '../middlewares/validacao.js';
import * as historicoService from '../services/historicoService.js';

/**
 * GET /demandas/:id/historico
 * Devolve os registros do histórico, do mais recente ao mais antigo. Não existe
 * rota para alterar ou apagar o histórico (escopo 2.2.7). O service confere
 * perfil, existência da demanda e vínculo com o projeto.
 */
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Identificador da demanda vindo da URL (400 se não for um número válido).
    const id = idObrigatorio(req.params.id, 'id');
    res.json(await historicoService.listarHistorico(req.usuario!, id));
  } catch (erro) {
    next(erro);
  }
}