/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/projetoRoutes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de projetos. Todos os perfis acessam; o que cada um enxerga é
 *            recortado no projetoService (escopo 2.1.1 a 2.1.3).
 */

import { Router } from 'express';
import * as projetoController from '../controllers/projetoController.js';
import { autenticar } from '../middlewares/autenticacao.js';

const projetoRoutes = Router();

projetoRoutes.use(autenticar);

projetoRoutes.get('/', projetoController.listar);
projetoRoutes.get('/:id/membros', projetoController.listarMembros);

export default projetoRoutes;
