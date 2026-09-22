/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/authRoutes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de autenticação. É o único grupo de rotas sem o middleware
 *            autenticar - afinal, é aqui que o token é obtido.
 */

import { Router } from 'express';
import * as authController from '../controllers/authController.js';

const authRoutes = Router();

authRoutes.post('/login', authController.login);

export default authRoutes;
