/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/comentarioRoutes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de comentários, montadas em /api/demandas/:id/comentarios.
 *            `mergeParams` deixa o :id da demanda, definido no caminho de
 *            montagem, disponível em req.params.
 *
 *            Só leitura e criação: comentários não são editados nem excluídos.
 */

import { Router } from 'express';
import * as comentarioController from '../controllers/comentarioController.js';
import { Acao } from '../domain/permissoes.js';
import { autenticar } from '../middlewares/autenticacao.js';
import { exigirPermissao } from '../middlewares/autorizacao.js';

const comentarioRoutes = Router({ mergeParams: true });

comentarioRoutes.use(autenticar);

comentarioRoutes.get('/', comentarioController.listar);
comentarioRoutes.post('/', exigirPermissao(Acao.COMENTAR), comentarioController.comentar);

export default comentarioRoutes;
