/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/demandaRoutes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de gerenciamento de demandas (escopo 2.2.8).
 *
 *            exigirPermissao barra aqui, com 403, o perfil que nunca pode fazer a
 *            ação - por exemplo, o Membro da Equipe tentando cancelar (2.1.3).
 *            Regras que dependem da demanda (de qual projeto ela é, a quem está
 *            atribuída, em que status está) ficam no demandaService.
 *
 *            NÃO existe rota DELETE, e não deve existir: o escopo proíbe a
 *            exclusão física de demandas. Cancelar é POST /:id/cancelar.
 */

import { Router } from 'express';
import * as demandaController from '../controllers/demandaController.js';
import { Acao } from '../domain/permissoes.js';
import { autenticar } from '../middlewares/autenticacao.js';
import { exigirPermissao } from '../middlewares/autorizacao.js';

const demandaRoutes = Router();

demandaRoutes.use(autenticar);

// A listagem com filtros (GET /) é do card #15 - ver docs/API.md.
demandaRoutes.post('/', exigirPermissao(Acao.CRIAR_DEMANDA), demandaController.criar);
demandaRoutes.get('/:id', demandaController.buscar);
demandaRoutes.put('/:id', exigirPermissao(Acao.EDITAR_DEMANDA), demandaController.editar);

// Sem exigirPermissao: todos os perfis mudam status, cada um dentro do que a
// máquina de estados permite - o Membro só nas duas transições dele (2.2.4).
demandaRoutes.patch('/:id/status', demandaController.alterarStatus);

demandaRoutes.patch(
  '/:id/responsavel',
  exigirPermissao(Acao.ATRIBUIR_RESPONSAVEL),
  demandaController.alterarResponsavel,
);
demandaRoutes.patch(
  '/:id/prioridade',
  exigirPermissao(Acao.ALTERAR_PRIORIDADE),
  demandaController.alterarPrioridade,
);
demandaRoutes.post('/:id/cancelar', exigirPermissao(Acao.CANCELAR_DEMANDA), demandaController.cancelar);

export default demandaRoutes;
