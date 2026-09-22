/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/projetoService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GET /projetos (docs/API.md). Administrador recebe todos; Líder e
 *            Membro, apenas os projetos aos quais estão vinculados.
 */

import { enxergaTodosOsProjetos } from '../domain/permissoes.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';

export async function listarProjetos(usuario: UsuarioAutenticado) {
  return enxergaTodosOsProjetos(usuario.perfil)
    ? projetoRepository.listarTodos()
    : projetoRepository.listarVinculadosAoUsuario(usuario.id);
}
