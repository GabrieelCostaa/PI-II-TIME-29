/**
 * ============================================================================
 * PROJETO INTEGRADOR II (PI-II)
 * ============================================================================
 * Autoria: Matheus Alves Kusuki de Almeida
 * RA: 26007007
 * Issue: #15 - Implementar listagem com filtros, busca e resumo do dashboard
 * 
 * Descrição:
 * - Controlador em TypeScript/Node.js responsável pelas rotas do Dashboard.
 * - GET /api/demandas: Listagem com filtros, busca FULLTEXT, ordenação e paginação.
 * - GET /api/dashboard/resumo: Resumo unificado de métricas, totais e alertas.
 * ============================================================================
 */

import { Request, Response } from 'express';
import pool from '../config/database';

// GET /api/demandas (Listagem com Filtros, Busca, Ordenação e Paginação)
export const listarDemandas = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { status, prioridade, tipo, busca, ordenarPor = 'data_criacao', ordem = 'DESC', pagina = 1, limite = 10 } = req.query;

    const offset = (Number(pagina) - 1) * Number(limite);
    const condicoes: string[] = [];
    const params: any[] = [];

    if (user?.perfil !== 'ADMIN') {
      condicoes.push('d.projeto_id IN (SELECT projeto_id FROM membros_projeto WHERE usuario_id = ?)');
      params.push(user.id);
    }

    if (status) { condicoes.push('d.status = ?'); params.push(status); }
    if (prioridade) { condicoes.push('d.prioridade = ?'); params.push(prioridade); }
    if (tipo) { condicoes.push('d.tipo = ?'); params.push(tipo); }

    if (busca) {
      condicoes.push('MATCH(d.titulo, d.descricao) AGAINST(? IN BOOLEAN MODE)');
      params.push(`${busca}*`);
    }

    const onde = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';

    const sql = `
      SELECT d.*, p.nome AS projeto_nome 
      FROM demandas d
      LEFT JOIN projetos p ON d.projeto_id = p.id
      ${onde}
      ORDER BY d.${ordenarPor} ${ordem}
      LIMIT ? OFFSET ?
    `;

    const [rows]: any = await pool.execute(sql, [...params, Number(limite), offset]);

    res.json({ sucesso: true, dados: rows });
  } catch (erro) {
    res.status(500).json({ erro: 'Erro ao buscar demandas' });
  }
};

// GET /api/dashboard/resumo (Resumo em uma única requisição)
export const obterResumoDashboard = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    let filtroProjeto = '';
    const params: any[] = [];

    if (user?.perfil !== 'ADMIN') {
      filtroProjeto = 'WHERE projeto_id IN (SELECT projeto_id FROM membros_projeto WHERE usuario_id = ?)';
      params.push(user.id);
    }

    const [total]: any = await pool.execute(`SELECT COUNT(*) as total FROM demandas ${filtroProjeto}`, params);
    const [porStatus]: any = await pool.execute(`SELECT status, COUNT(*) as qtd FROM demandas ${filtroProjeto} GROUP BY status`, params);
    const [porPrioridade]: any = await pool.execute(`SELECT prioridade, COUNT(*) as qtd FROM demandas ${filtroProjeto} GROUP BY prioridade`, params);

    const ondeCriticas = filtroProjeto ? `${filtroProjeto} AND prioridade = 'CRITICA' AND status != 'CONCLUIDA'` : "WHERE prioridade = 'CRITICA' AND status != 'CONCLUIDA'";
    const [criticas]: any = await pool.execute(`SELECT * FROM demandas ${ondeCriticas}`, params);

    const ondePrazo = filtroProjeto ? `${filtroProjeto} AND status != 'CONCLUIDA' AND data_prazo BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 3 DAY)` : "WHERE status != 'CONCLUIDA' AND data_prazo BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 3 DAY)";
    const [proximas]: any = await pool.execute(`SELECT * FROM demandas ${ondePrazo}`, params);

    res.json({
      totalDemandas: total[0].total,
      porStatus,
      porPrioridade,
      demandasCriticas: criticas,
      proximasDoPrazo: proximas
    });
  } catch (erro) {
    res.status(500).json({ erro: 'Erro ao gerar resumo do dashboard' });
  }
};

import { Request, Response } from 'express';
import pool from '../config/database';

// GET /api/demandas (Listagem com Filtros, Busca, Ordenação e Paginação)
export const listarDemandas = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { status, prioridade, tipo, busca, ordenarPor = 'data_criacao', ordem = 'DESC', pagina = 1, limite = 10 } = req.query;

    const offset = (Number(pagina) - 1) * Number(limite);
    const condicoes: string[] = [];
    const params: any[] = [];

    if (user?.perfil !== 'ADMIN') {
      condicoes.push('d.projeto_id IN (SELECT projeto_id FROM membros_projeto WHERE usuario_id = ?)');
      params.push(user.id);
    }

    if (status) { condicoes.push('d.status = ?'); params.push(status); }
    if (prioridade) { condicoes.push('d.prioridade = ?'); params.push(prioridade); }
    if (tipo) { condicoes.push('d.tipo = ?'); params.push(tipo); }

    if (busca) {
      condicoes.push('MATCH(d.titulo, d.descricao) AGAINST(? IN BOOLEAN MODE)');
      params.push(`${busca}*`);
    }

    const onde = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';

    const sql = `
      SELECT d.*, p.nome AS projeto_nome 
      FROM demandas d
      LEFT JOIN projetos p ON d.projeto_id = p.id
      ${onde}
      ORDER BY d.${ordenarPor} ${ordem}
      LIMIT ? OFFSET ?
    `;

    const [rows]: any = await pool.execute(sql, [...params, Number(limite), offset]);

    res.json({ sucesso: true, dados: rows });
  } catch (erro) {
    res.status(500).json({ erro: 'Erro ao buscar demandas' });
  }
};

// GET /api/dashboard/resumo (Resumo em uma única requisição)
export const obterResumoDashboard = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    let filtroProjeto = '';
    const params: any[] = [];

    if (user?.perfil !== 'ADMIN') {
      filtroProjeto = 'WHERE projeto_id IN (SELECT projeto_id FROM membros_projeto WHERE usuario_id = ?)';
      params.push(user.id);
    }

    const [total]: any = await pool.execute(`SELECT COUNT(*) as total FROM demandas ${filtroProjeto}`, params);
    const [porStatus]: any = await pool.execute(`SELECT status, COUNT(*) as qtd FROM demandas ${filtroProjeto} GROUP BY status`, params);
    const [porPrioridade]: any = await pool.execute(`SELECT prioridade, COUNT(*) as qtd FROM demandas ${filtroProjeto} GROUP BY prioridade`, params);

    const ondeCriticas = filtroProjeto ? `${filtroProjeto} AND prioridade = 'CRITICA' AND status != 'CONCLUIDA'` : "WHERE prioridade = 'CRITICA' AND status != 'CONCLUIDA'";
    const [criticas]: any = await pool.execute(`SELECT * FROM demandas ${ondeCriticas}`, params);

    const ondePrazo = filtroProjeto ? `${filtroProjeto} AND status != 'CONCLUIDA' AND data_prazo BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 3 DAY)` : "WHERE status != 'CONCLUIDA' AND data_prazo BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 3 DAY)";
    const [proximas]: any = await pool.execute(`SELECT * FROM demandas ${ondePrazo}`, params);

    res.json({
      totalDemandas: total[0].total,
      porStatus,
      porPrioridade,
      demandasCriticas: criticas,
      proximasDoPrazo: proximas
    });
  } catch (erro) {
    res.status(500).json({ erro: 'Erro ao gerar resumo do dashboard' });
  }
};
