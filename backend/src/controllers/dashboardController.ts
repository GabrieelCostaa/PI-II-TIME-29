/**
 * ============================================================================
 * PROJETO INTEGRADOR II (PI-II)
 * ============================================================================
 * Autoria original: Matheus Alves Kusuki de Almeida
 * Correção: Henrique Monteiro (@HenriqueVMonteiro)
 * Issue: #15 - Implementar listagem com filtros, busca e resumo do dashboard
 *
 * O que mudou na correção (a lógica de negócio original foi preservada, só
 * reorganizada em repository/service, como pedem os READMEs de
 * backend/src/repositories/ e backend/src/services/):
 * - GET /demandas mudou para controllers/demandaController.ts - este arquivo
 *   ficou só com o resumo do dashboard, como o nome já dizia;
 * - tabela "membros_projeto" não existe no schema - é "projeto_membros"
 *   (database/schema.sql);
 * - coluna "data_prazo" não existe - é "prazo_finalizacao";
 * - perfil de administrador é "ADMINISTRADOR" (domain/enums.ts), não "ADMIN" -
 *   a comparação antiga nunca era verdadeira para ninguém;
 * - a rota não tinha o middleware de autenticação, então req.user nunca vinha
 *   preenchido e a consulta de escopo por projeto rodava para todo mundo,
 *   inclusive Administrador;
 * - janela de "próximas do prazo" era só 3 dias e não incluía atrasadas;
 *   o escopo (2.4) e o dashboard.js original do Gabriel já usavam 7 dias
 *   incluindo o que já venceu;
 * - faltava "porTipo", exigido pelo escopo 2.4 e pelo tipo ResumoDashboard
 *   (domain/tipos.ts).
 * ============================================================================
 */

import type { NextFunction, Request, Response } from 'express';
import * as dashboardService from '../services/dashboardService.js';

// GET /api/dashboard/resumo (escopo 2.4)
export async function obterResumo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const resumo = await dashboardService.obterResumo(req.usuario!);
    res.json(resumo);
  } catch (erro) {
    next(erro);
  }
}
