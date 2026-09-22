/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/index.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Ponto único de montagem das rotas da API. Cada grupo de rotas
 *            abaixo corresponde a um card do GitHub Projects - ao implementar um
 *            módulo, remova o comentário e monte o router correspondente.
 *            O contrato completo está em docs/API.md.
 */

import { Router } from 'express';
import { bancoEstaAcessivel } from '../config/database.js';
import { listarDemandas, obterResumoDashboard } from '../controllers/dashboardController';

const rotas = Router();

/**
 * Health check - confirma que a API subiu e que o MySQL está acessível.
 * Útil na apresentação para a banca: um GET só já mostra o sistema de pé.
 */
rotas.get('/health', async (_req, res) => {
  const banco = await bancoEstaAcessivel();
  res.status(banco ? 200 : 503).json({
    api: 'ok',
    banco: banco ? 'ok' : 'indisponível',
  });
});

// Rotas da Issue #15 (Listagem de demandas e Resumo do Dashboard)
rotas.get('/demandas', listarDemandas);
rotas.get('/dashboard/resumo', obterResumoDashboard);

// Rotas a implementar - ver docs/API.md e os cards no GitHub Projects:
//
//   rotas.use('/auth',      authRoutes);        // POST /auth/login
//   rotas.use('/projetos',  projetoRoutes);     // GET  /projetos
//   rotas.use('/usuarios',  usuarioRoutes);     // GET  /usuarios
//   rotas.use('/feriados',  feriadoRoutes);     // GET  /feriados/verificar?data=
//
// Atenção: NÃO existe rota DELETE em nenhum módulo. O escopo (2.2.8) proíbe a
// exclusão física de demandas - "cancelar" é uma mudança de status.

export default rotas;
