/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/routes/index.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Coautor: Murilo Joaquim (@mu12348) - ligou as rotas de login e usuários
 *          (Reunião 4, Aluno 1).
 * Descrição: Ponto único de montagem das rotas da API. Cada grupo de rotas
 *            abaixo corresponde a um card do GitHub Projects - ao implementar um
 *            módulo, remova o comentário e monte o router correspondente.
 *            O contrato completo está em docs/API.md.
 */

import { Router } from 'express';
import { bancoEstaAcessivel } from '../config/database.js';
import { login } from '../controllers/authController.js';
import { listar as listarUsuarios } from '../controllers/usuarioController.js';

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

// POST /auth/login (Reunião 4, Aluno 1) - única rota de escrita que não exige
// nada de autenticação prévia, já que é ela quem confere as credenciais.
rotas.post('/auth/login', login);

// GET /usuarios (Reunião 4, Aluno 1) - sem controle de permissão por perfil
// nesta etapa (ver comentário em usuarioController.ts).
rotas.get('/usuarios', listarUsuarios);

// Rotas a implementar - ver docs/API.md e os cards no GitHub Projects:
//
//   rotas.use('/projetos',  projetoRoutes);    // GET  /projetos
//   rotas.use('/demandas',  demandaRoutes);    // CRUD + status/responsável/prioridade/cancelar
//   rotas.use('/dashboard', dashboardRoutes);  // GET  /dashboard/resumo
//   rotas.use('/feriados',  feriadoRoutes);    // GET  /feriados/verificar?data=
//
// Atenção: NÃO existe rota DELETE em nenhum módulo. O escopo (2.2.8) proíbe a
// exclusão física de demandas - "cancelar" é uma mudança de status.

export default rotas;
