/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/historicoService.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Consulta do histórico de alterações da demanda (escopo 2.2.7).
 *            Somente leitura: o histórico nunca é apagado nem editado.
 */

import { Acao, perfilPode } from '../domain/permissoes.js';
import type { RegistroHistorico } from '../domain/tipos.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';
import * as historicoRepository from '../repositories/historicoRepository.js';
import { ErroPermissao } from '../utils/erros.js';
import { carregarComAcesso } from './demandaGestaoService.js';

/** GET /demandas/:id/historico - do mais recente para o mais antigo. */
export async function listarHistorico(
  usuario: UsuarioAutenticado,
  demandaId: number,
): Promise<RegistroHistorico[]> {
  if (!perfilPode(usuario.perfil, Acao.VISUALIZAR_HISTORICO)) {
    throw new ErroPermissao('Seu perfil não permite ver o histórico.');
  }
  // 404 se a demanda não existe; 403 se o usuário não é do projeto dela.
  await carregarComAcesso(usuario, demandaId);
  return historicoRepository.listarPorDemanda(demandaId);
}