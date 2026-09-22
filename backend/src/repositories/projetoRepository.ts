/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/projetoRepository.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Acesso às tabelas `projetos` e `projeto_membros`. Os projetos são
 *            previamente cadastrados no banco (escopo 2.1), por isso só há leitura.
 *
 *            A tabela projeto_membros é o que sustenta o recorte de visibilidade
 *            das seções 2.1.2 e 2.1.3: Líder e Membro enxergam apenas os projetos
 *            AOS QUAIS ESTÃO VINCULADOS.
 */

import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { PerfilUsuario } from '../domain/enums.js';
import type { MembroProjeto, Projeto } from '../domain/tipos.js';

/** Pool ou conexão de uma transação em andamento - as consultas aceitam os dois. */
type Executor = Pool | PoolConnection;

interface LinhaProjeto extends RowDataPacket {
  id: number;
  nome: string;
  descricao: string | null;
  ativo: number;
  criado_em: string;
}

interface LinhaMembro extends RowDataPacket {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

function paraProjeto(linha: LinhaProjeto): Projeto {
  return {
    id: linha.id,
    nome: linha.nome,
    descricao: linha.descricao,
    ativo: Boolean(linha.ativo),
    criadoEm: linha.criado_em,
  };
}

/** Todos os projetos ativos - visão do Administrador (2.1.1). */
export async function listarTodos(): Promise<Projeto[]> {
  const [linhas] = await pool.query<LinhaProjeto[]>(
    `SELECT id, nome, descricao, ativo, criado_em
       FROM projetos
      WHERE ativo = TRUE
      ORDER BY nome`,
  );
  return linhas.map(paraProjeto);
}

/** Projetos ativos aos quais o usuário está vinculado - visão do Líder e do Membro. */
export async function listarDoUsuario(usuarioId: number): Promise<Projeto[]> {
  const [linhas] = await pool.query<LinhaProjeto[]>(
    `SELECT p.id, p.nome, p.descricao, p.ativo, p.criado_em
       FROM projetos p
       JOIN projeto_membros pm ON pm.projeto_id = p.id
      WHERE pm.usuario_id = ? AND p.ativo = TRUE
      ORDER BY p.nome`,
    [usuarioId],
  );
  return linhas.map(paraProjeto);
}

export async function buscarPorId(id: number): Promise<Projeto | null> {
  const [linhas] = await pool.query<LinhaProjeto[]>(
    'SELECT id, nome, descricao, ativo, criado_em FROM projetos WHERE id = ?',
    [id],
  );
  const linha = linhas[0];
  return linha ? paraProjeto(linha) : null;
}

/**
 * Indica se o usuário está vinculado ao projeto. Recebe opcionalmente a conexão
 * de uma transação, para que a verificação enxergue o mesmo estado do banco que a
 * operação que ela está protegendo.
 */
export async function usuarioEstaVinculado(
  projetoId: number,
  usuarioId: number,
  executor: Executor = pool,
): Promise<boolean> {
  const [linhas] = await executor.query<RowDataPacket[]>(
    'SELECT 1 FROM projeto_membros WHERE projeto_id = ? AND usuario_id = ? LIMIT 1',
    [projetoId, usuarioId],
  );
  return linhas.length > 0;
}

/**
 * Integrantes ativos vinculados ao projeto. Alimenta o seletor de responsável da
 * tela de cadastro: o responsável de uma demanda precisa ser membro do projeto.
 */
export async function listarMembros(projetoId: number): Promise<MembroProjeto[]> {
  const [linhas] = await pool.query<LinhaMembro[]>(
    `SELECT u.id, u.nome, u.perfil
       FROM usuarios u
       JOIN projeto_membros pm ON pm.usuario_id = u.id
      WHERE pm.projeto_id = ? AND u.ativo = TRUE
      ORDER BY u.nome`,
    [projetoId],
  );
  return linhas.map((l) => ({ id: l.id, nome: l.nome, perfil: l.perfil }));
}
