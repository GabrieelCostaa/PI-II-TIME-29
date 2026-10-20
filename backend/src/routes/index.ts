/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/index.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Coautor: Henrique Monteiro (@HenriqueVMonteiro) - ligou as rotas de
 *          autenticação, projetos, usuários e demandas/dashboard (issues #15
 *          e #16).
 * Coautor: Matheus Milanez (@milanez8) - ligou POST /demandas (escopo
 *          2.2.5).
 * Descrição: Ponto único de montagem das rotas da API. Cada grupo de rotas
 *            abaixo corresponde a um card do GitHub Projects - ao implementar um
 *            módulo, remova o comentário e monte o router correspondente.
 *            O contrato completo está em docs/API.md.
 */

import { Router } from 'express';
import { bancoEstaAcessivel } from '../config/database.js';
import { login } from '../controllers/authController.js';
import {
  criar as criarDemanda,
  listar as listarDemandas,
  obter as obterDemanda,
} from '../controllers/demandaController.js';
import { obterResumo as obterResumoDashboard } from '../controllers/dashboardController.js';
import { listar as listarProjetos } from '../controllers/projetoController.js';
import { listar as listarUsuarios } from '../controllers/usuarioController.js';
import { Acao } from '../domain/permissoes.js';
import { autenticar } from '../middlewares/autenticacao.js';
import { exigirPermissao } from '../middlewares/autorizacao.js';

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

// POST /auth/login (docs/API.md) - única rota de escrita que não exige token,
// já que é ela quem emite o token.
rotas.post('/auth/login', login);

// Todas as rotas abaixo desta linha exigem Authorization: Bearer <token>.
rotas.use(autenticar);

// GET /projetos e GET /usuarios (docs/API.md) - cadastrados previamente no
// banco (escopo 2.1), por isso só têm leitura.
rotas.get('/projetos', listarProjetos);
rotas.get('/usuarios', listarUsuarios);

// Issue #15 - listagem de demandas (2.2.9 e 2.3) e resumo do dashboard (2.4).
rotas.get('/demandas', listarDemandas);
// GET /demandas/:id - carrega uma demanda para a tela de Cadastro/Edição (e para
// Detalhes). Mesmo recorte por projeto da listagem; fora dele, 404.
rotas.get('/demandas/:id', obterDemanda);

// POST /demandas (docs/API.md, escopo 2.2.5) - cadastro de demanda. Só Administrador
// e Líder de Projeto têm CRIAR_DEMANDA (domain/permissoes.ts); Membro recebe 403.
// Status e datas são definidos pelo servidor, nunca pelo corpo da requisição.
rotas.post('/demandas', exigirPermissao(Acao.CRIAR_DEMANDA), criarDemanda);

rotas.get('/dashboard/resumo', obterResumoDashboard);

// Rotas a implementar - ver docs/API.md e os cards no GitHub Projects:
//
//   rotas.put('/demandas/:id', ...);                 // edição, status, responsável,
//   // prioridade e cancelamento (POST /demandas já está ligado acima)
//   rotas.use('/feriados',  feriadoRoutes);         // GET  /feriados/verificar?data=
//   // comentários e histórico entram junto com a issue #13
//
// Atenção: NÃO existe rota DELETE em nenhum módulo. O escopo (2.2.8) proíbe a
// exclusão física de demandas - "cancelar" é uma mudança de status.

export default rotas;
