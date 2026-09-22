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
import authRoutes from './authRoutes.js';
import comentarioRoutes from './comentarioRoutes.js';
import demandaRoutes from './demandaRoutes.js';
import historicoRoutes from './historicoRoutes.js';
import projetoRoutes from './projetoRoutes.js';
import usuarioRoutes from './usuarioRoutes.js';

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

// Autenticação e permissões por perfil - card #11
rotas.use('/auth', authRoutes);           // POST /auth/login
rotas.use('/projetos', projetoRoutes);    // GET  /projetos, GET /projetos/:id/membros
rotas.use('/usuarios', usuarioRoutes);    // GET  /usuarios (só Administrador)

// Comentários e histórico de alterações - card #13. Montados ANTES de
// /demandas para que a requisição não passe duas vezes pelo middleware autenticar.
rotas.use('/demandas/:id/comentarios', comentarioRoutes);  // GET e POST
rotas.use('/demandas/:id/historico', historicoRoutes);     // só GET

// Gerenciamento de demandas com máquina de estados - card #12
rotas.use('/demandas', demandaRoutes);    // cadastrar, detalhar, editar, status, responsável,
                                          // prioridade e cancelar

// Rotas a implementar - ver docs/API.md e os cards no GitHub Projects:
//
//   rotas.use('/dashboard', dashboardRoutes);  // GET  /dashboard/resumo
//   rotas.use('/feriados',  feriadoRoutes);    // GET  /feriados/verificar?data=
//
// Atenção: NÃO existe rota DELETE em nenhum módulo. O escopo (2.2.8) proíbe a
// exclusão física de demandas - "cancelar" é uma mudança de status.

export default rotas;
