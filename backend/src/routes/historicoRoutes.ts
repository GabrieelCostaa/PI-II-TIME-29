/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/historicoRoutes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rota do histórico de alterações, montada em
 *            /api/demandas/:id/historico.
 *
 *            Existe apenas o GET. O escopo (2.2.7) exige que o histórico nunca
 *            seja apagado; os registros são gravados pelo demandaService, na mesma
 *            transação de cada alteração - nunca por uma rota.
 */

import { Router } from 'express';
import * as historicoController from '../controllers/historicoController.js';
import { Acao } from '../domain/permissoes.js';
import { autenticar } from '../middlewares/autenticacao.js';
import { exigirPermissao } from '../middlewares/autorizacao.js';

const historicoRoutes = Router({ mergeParams: true });

historicoRoutes.use(autenticar);

historicoRoutes.get('/', exigirPermissao(Acao.VISUALIZAR_HISTORICO), historicoController.listar);

export default historicoRoutes;
