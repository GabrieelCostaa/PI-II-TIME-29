/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/usuarioService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Consulta de usuários. Os usuários são previamente cadastrados no banco
 *            (escopo 2.1), então não há criação, edição nem exclusão.
 *
 *            Quem pode chamar é decidido na rota: "visualizar todos os usuários" é
 *            permissão exclusiva do Administrador (2.1.1). Para escolher o
 *            responsável de uma demanda, Líder e Membro usam a lista de membros do
 *            projeto (projetoService.listarMembros).
 */

import type { Usuario } from '../domain/tipos.js';
import * as usuarioRepository from '../repositories/usuarioRepository.js';

export async function listarTodos(): Promise<Usuario[]> {
  return usuarioRepository.listarTodos();
}
