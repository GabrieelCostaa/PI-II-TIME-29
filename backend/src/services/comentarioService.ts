/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/comentarioService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Comentários das demandas (escopo 2.2.6) - dúvidas, observações,
 *            justificativas, informações técnicas ou atualizações sobre o
 *            andamento da atividade.
 *
 *            Todos os perfis comentam (2.1.1 a 2.1.3), mas só nas demandas que
 *            enxergam. Comentar é permitido mesmo em demanda concluída ou
 *            cancelada: registrar por que ela foi encerrada é justamente um dos
 *            usos previstos no escopo.
 */

import type { Comentario, UsuarioAutenticado } from '../domain/tipos.js';
import * as comentarioRepository from '../repositories/comentarioRepository.js';
import { ErroNaoEncontrado } from '../utils/erros.js';
import * as demandaService from './demandaService.js';

export async function listar(usuario: UsuarioAutenticado, demandaId: number): Promise<Comentario[]> {
  // Quem não enxerga a demanda recebe o mesmo 404 que receberia nos detalhes dela.
  await demandaService.buscar(usuario, demandaId);
  return comentarioRepository.listarDaDemanda(demandaId);
}

/** Registra o comentário. Autor, demanda, data e hora são definidos aqui e no banco. */
export async function comentar(
  usuario: UsuarioAutenticado,
  demandaId: number,
  texto: string,
): Promise<Comentario> {
  await demandaService.buscar(usuario, demandaId);

  const id = await comentarioRepository.inserir(demandaId, usuario.id, texto);
  const comentario = await comentarioRepository.buscarPorId(id);
  if (!comentario) throw new ErroNaoEncontrado('Comentário');
  return comentario;
}
