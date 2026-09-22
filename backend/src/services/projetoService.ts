/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/projetoService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Regras de visibilidade de projetos - o "recorte por projeto" das
 *            seções 2.1.2 e 2.1.3 do escopo. O Administrador enxerga todos os
 *            projetos; Líder e Membro, apenas aqueles aos quais estão vinculados.
 *
 *            garantirAcessoAoProjeto() é usada também pelos services de demandas
 *            e comentários: toda operação sobre uma demanda passa, antes, pela
 *            pergunta "este usuário pode ver o projeto dela?".
 */

import type { Pool, PoolConnection } from 'mysql2/promise';
import { enxergaTodosOsProjetos } from '../domain/permissoes.js';
import type { MembroProjeto, Projeto, UsuarioAutenticado } from '../domain/tipos.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import { ErroNaoEncontrado } from '../utils/erros.js';

/** Projetos que o usuário pode ver, conforme o perfil. */
export async function listarVisiveis(usuario: UsuarioAutenticado): Promise<Projeto[]> {
  return enxergaTodosOsProjetos(usuario.perfil)
    ? projetoRepository.listarTodos()
    : projetoRepository.listarDoUsuario(usuario.id);
}

/** Indica se o usuário enxerga o projeto informado. */
export async function podeVerProjeto(
  usuario: UsuarioAutenticado,
  projetoId: number,
  executor?: Pool | PoolConnection,
): Promise<boolean> {
  if (enxergaTodosOsProjetos(usuario.perfil)) return true;
  return projetoRepository.usuarioEstaVinculado(projetoId, usuario.id, executor);
}

/**
 * Devolve o projeto se o usuário puder vê-lo; caso contrário, 404.
 *
 * Projeto inexistente, inativo ou de outra equipe recebem a mesma resposta, e é
 * de propósito: responder 403 para "existe, mas não é seu" permitiria descobrir,
 * por tentativa, quais projetos existem no sistema.
 */
export async function garantirAcessoAoProjeto(
  usuario: UsuarioAutenticado,
  projetoId: number,
): Promise<Projeto> {
  const projeto = await projetoRepository.buscarPorId(projetoId);
  if (!projeto || !projeto.ativo || !(await podeVerProjeto(usuario, projetoId))) {
    throw new ErroNaoEncontrado('Projeto');
  }
  return projeto;
}

/** Integrantes do projeto - quem pode ser responsável por uma demanda dele. */
export async function listarMembros(
  usuario: UsuarioAutenticado,
  projetoId: number,
): Promise<MembroProjeto[]> {
  await garantirAcessoAoProjeto(usuario, projetoId);
  return projetoRepository.listarMembros(projetoId);
}
