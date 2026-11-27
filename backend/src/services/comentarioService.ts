/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/comentarioService.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Regras dos comentários da demanda (escopo 2.2.6). Todos os perfis
 *            comentam, mas só em demandas que conseguem enxergar (projeto
 *            vinculado). Autor e data/hora são definidos pelo servidor.
 */

import { Acao, perfilPode } from '../domain/permissoes.js';
import type { Comentario } from '../domain/tipos.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';
import * as comentarioRepository from '../repositories/comentarioRepository.js';
import { ErroPermissao } from '../utils/erros.js';
import { carregarComAcesso } from './demandaGestaoService.js';

/** GET /demandas/:id/comentarios */
export async function listarComentarios(
  usuario: UsuarioAutenticado,
  demandaId: number,
): Promise<Comentario[]> {
  // 404 se a demanda não existe; 403 se o usuário não é do projeto dela.
  await carregarComAcesso(usuario, demandaId);
  return comentarioRepository.listarPorDemanda(demandaId);
}

/** POST /demandas/:id/comentarios */
export async function comentar(
  usuario: UsuarioAutenticado,
  demandaId: number,
  texto: string,
): Promise<Comentario> {
  if (!perfilPode(usuario.perfil, Acao.COMENTAR)) {
    throw new ErroPermissao('Seu perfil não permite comentar.');
  }
  // 404 se a demanda não existe; 403 se o usuário não é do projeto dela.
  await carregarComAcesso(usuario, demandaId);
  return comentarioRepository.inserir(demandaId, usuario.id, texto);
}