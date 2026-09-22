/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/historicoService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Consulta do histórico de alterações (escopo 2.2.7).
 *
 *            Este service só LÊ. Quem grava o histórico é o demandaService, dentro
 *            da mesma transação de cada alteração - é isso que torna o registro
 *            automático e impede que uma mudança fique sem rastro. O histórico
 *            nunca é editado nem apagado, nem quando a demanda é cancelada.
 */

import { descreverAlteracao } from '../domain/historico.js';
import type { RegistroHistoricoDescrito, UsuarioAutenticado } from '../domain/tipos.js';
import * as historicoRepository from '../repositories/historicoRepository.js';
import * as demandaService from './demandaService.js';

/** Histórico da demanda, do mais recente ao mais antigo, com a frase de cada registro. */
export async function listar(
  usuario: UsuarioAutenticado,
  demandaId: number,
): Promise<RegistroHistoricoDescrito[]> {
  await demandaService.buscar(usuario, demandaId);

  const registros = await historicoRepository.listarDaDemanda(demandaId);
  return registros.map((registro) => ({ ...registro, descricao: descreverAlteracao(registro) }));
}
