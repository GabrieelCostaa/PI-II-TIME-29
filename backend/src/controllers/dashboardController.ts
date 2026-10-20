/**
 * ============================================================================
 * PROJETO INTEGRADOR II (PI-II)
 * ============================================================================
 * Autoria original: Matheus Alves Kusuki de Almeida
 * Coautor / Ajustes: Matheus Alves Kusuki de Almeida (RA 26007007) & Henrique Monteiro (@HenriqueVMonteiro)
 * Issue: #15 - Implementar listagem com filtros, busca e resumo do dashboard
 *
 * O que mudou na correção (a lógica de negócio original foi preservada, só
 * reorganizada em repository/service, como pedem os READMEs de
 * backend/src/repositories/ e backend/src/services/):
 * - GET /demandas mudou para controllers/demandaController.ts - este arquivo
 *   ficou só com o resumo do dashboard, como o nome já dizia;
 * - tabela "membros_projeto" não existe no schema - é "projeto_membros"
 *   (database/schema.sql);
 * - coluna "data_prazo" não existe - é "prazo_finalizacao";
 * - perfil de administrador é "ADMINISTRADOR" (domain/enums.ts), não "ADMIN" -
 *   a comparação antiga nunca era verdadeira para ninguém;
 * - a rota não tinha o middleware de autenticação, então req.user nunca vinha
 *   preenchido e a consulta de escopo por projeto rodava para todo mundo,
 *   inclusive Administrador;
 * - janela de "próximas do prazo" era só 3 dias e não incluía atrasadas;
 *   o escopo (2.4) e o dashboard.js original do Gabriel já usavam 7 dias
 *   incluindo o que já venceu;
 * - faltava "porTipo", exigido pelo escopo 2.4 e pelo tipo ResumoDashboard
 *   (domain/tipos.ts).
 * - Adicionado suporte e validação ao parâmetro opcional ?dias= para customizar 
 *   a janela de próximas do prazo e retornar erro 400 em caso de valores inválidos.
 * ============================================================================
 */

import type { NextFunction, Request, Response } from 'express';
import * as dashboardService from '../services/dashboardService.js';
import { ErroValidacao } from '../utils/erros.js';

// GET /api/dashboard/resumo (escopo 2.4)
export async function obterResumo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // ?dias=3 muda a janela de "próximas do prazo". Sem o parâmetro, vale o padrão (7 dias).
    const dias = req.query.dias === undefined ? undefined : Number(req.query.dias);
    if (dias !== undefined && (!Number.isInteger(dias) || dias < 1 || dias > 365)) {
      throw new ErroValidacao('O parâmetro "dias" deve ser um número inteiro entre 1 e 365.');
    }

    const resumo = await dashboardService.obterResumo(req.usuario!, dias);
    res.json(resumo);
  } catch (erro) {
    next(erro);
  }
}
