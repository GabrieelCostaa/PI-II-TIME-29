/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/index.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Coautor: Henrique Monteiro (@HenriqueVMonteiro) - ligou as rotas de
 *          autenticação, projetos, usuários, demandas/dashboard (issues #15 e
 *          #16) e, na Reunião 5, as de gestão da demanda, comentários,
 *          histórico, membros do projeto e feriados.
 * Coautor: Matheus Milanez (@milanez8) - ligou POST /demandas (escopo
 *          2.2.5).
 * Descrição: Ponto único de montagem das rotas da API. O contrato completo
 *            está em docs/API.md. As regras de permissão de cada rota ficam nos
 *            services - aqui só se decide qual controller atende qual caminho.
 */

import { Router } from 'express';
import { bancoEstaAcessivel } from '../config/database.js';
import { login } from '../controllers/authController.js';
import * as comentarioController from '../controllers/comentarioController.js';
import { obterResumo as obterResumoDashboard } from '../controllers/dashboardController.js';
import { criar as criarDemanda, listar as listarDemandas } from '../controllers/demandaController.js';
import * as gestaoController from '../controllers/demandaGestaoController.js';
import { verificar as verificarFeriado } from '../controllers/feriadoController.js';
import { listar as listarHistorico } from '../controllers/historicoController.js';
import * as projetoController from '../controllers/projetoController.js';
import { listar as listarUsuarios } from '../controllers/usuarioController.js';
import { Acao } from '../domain/permissoes.js';
import { autenticar } from '../middlewares/autenticacao.js';
import { exigirPermissao } from '../middlewares/autorizacao.js';

const rotas = Router();

/**
 * Health check - confirma que a API subiu e que o Oracle está acessível.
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

// Projetos e usuários são cadastrados previamente no banco (escopo 2.1), por
// isso só têm leitura. /projetos/:id/membros lista quem pode ser responsável
// por uma demanda do projeto.
rotas.get('/projetos', projetoController.listar);
rotas.get('/projetos/:id/membros', projetoController.listarMembros);
rotas.get('/usuarios', listarUsuarios);

// Listagem (2.2.9 e 2.3) e cadastro (2.2.5). Só Administrador e Líder têm
// CRIAR_DEMANDA (domain/permissoes.ts); o Membro recebe 403.
rotas.get('/demandas', listarDemandas);
rotas.post('/demandas', exigirPermissao(Acao.CRIAR_DEMANDA), criarDemanda);

// Gestão de uma demanda já cadastrada (Reunião 5, item 3): detalhes, edição,
// ciclo de vida do status (2.2.4), responsável, prioridade e cancelamento.
// Cada alteração grava o histórico na mesma transação (2.2.7).
rotas.get('/demandas/:id', gestaoController.obter);
rotas.put('/demandas/:id', gestaoController.editar);
rotas.patch('/demandas/:id/status', gestaoController.alterarStatus);
rotas.patch('/demandas/:id/responsavel', gestaoController.alterarResponsavel);
rotas.patch('/demandas/:id/prioridade', gestaoController.alterarPrioridade);
rotas.post('/demandas/:id/cancelar', gestaoController.cancelar);

// Comentários (2.2.6) e histórico de alterações (2.2.7, somente leitura).
rotas.get('/demandas/:id/comentarios', comentarioController.listar);
rotas.post('/demandas/:id/comentarios', comentarioController.criar);
rotas.get('/demandas/:id/historico', listarHistorico);

// Resumo da tela inicial (2.4).
rotas.get('/dashboard/resumo', obterResumoDashboard);

// Consulta de feriado nacional (2.2.5), para a tela avisar antes do envio. A
// validação que vale continua sendo a do cadastro e da edição, no servidor.
rotas.get('/feriados/verificar', verificarFeriado);

// Atenção: NÃO existe rota DELETE em nenhum módulo. O escopo (2.2.8) proíbe a
// exclusão física de demandas - "cancelar" é uma mudança de status.

export default rotas;
