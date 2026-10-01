/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/usuarioController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: GET /usuarios (Reunião 4, Aluno 1). Sem controle de permissão
 *            por perfil nesta etapa - a Reunião 4 (seção 5) diz explicitamente
 *            que isso fica para uma etapa futura, então qualquer chamada
 *            devolve a lista.
 */

import type { NextFunction, Request, Response } from 'express';
import { listarUsuarios } from '../services/usuarioService.js';

export function listar(_req: Request, res: Response, next: NextFunction): void {
  try {
    const usuarios = listarUsuarios();
    res.status(200).json({ usuarios });
  } catch (erro) {
    next(erro);
  }
}