/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/usuarioController.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: GET /api/usuarios. A restrição ao Administrador é aplicada na rota,
 *            pelo middleware exigirPermissao.
 */

import type { Request, Response } from 'express';
import * as usuarioService from '../services/usuarioService.js';

export async function listar(_req: Request, res: Response): Promise<void> {
  res.json(await usuarioService.listarTodos());
}
