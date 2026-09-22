/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/usuarioRoutes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de usuários. "Visualizar todos os usuários" é permissão
 *            exclusiva do Administrador (escopo 2.1.1) - os demais perfis recebem
 *            403 antes mesmo de o controller ser chamado.
 */

import { Router } from 'express';
import * as usuarioController from '../controllers/usuarioController.js';
import { autenticar } from '../middlewares/autenticacao.js';
import { exigirPermissao } from '../middlewares/autorizacao.js';
import { Acao } from '../domain/permissoes.js';

const usuarioRoutes = Router();

usuarioRoutes.use(autenticar, exigirPermissao(Acao.VISUALIZAR_TODOS_USUARIOS));

usuarioRoutes.get('/', usuarioController.listar);

export default usuarioRoutes;
