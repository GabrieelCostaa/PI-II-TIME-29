/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/projetoService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Regras de acesso a projetos (escopo 2.1). Administrador enxerga
 *            todos; Líder e Membro, apenas os projetos aos quais estão
 *            vinculados. `usuarioAcessaProjeto` é a pergunta única que os
 *            services de demanda fazem antes de ler ou alterar qualquer coisa.
 */

import { enxergaTodosOsProjetos } from '../domain/permissoes.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import type { MembroDoProjeto } from '../repositories/projetoRepository.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';
import { ErroPermissao } from '../utils/erros.js';

/** GET /projetos (docs/API.md). */
export async function listarProjetos(usuario: UsuarioAutenticado) {
  return enxergaTodosOsProjetos(usuario.perfil)
    ? projetoRepository.listarTodos()
    : projetoRepository.listarVinculadosAoUsuario(usuario.id);
}

/** true se o perfil enxerga tudo ou se o usuário está vinculado ao projeto. */
export async function usuarioAcessaProjeto(
  usuario: UsuarioAutenticado,
  projetoId: number,
): Promise<boolean> {
  if (enxergaTodosOsProjetos(usuario.perfil)) return true;
  const vinculados = await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);
  return vinculados.includes(projetoId);
}

/**
 * GET /projetos/:id/membros - quem pode ser responsável por uma demanda do
 * projeto. Existe porque GET /usuarios é só do Administrador: sem esta rota o
 * Líder de Projeto teria a permissão de atribuir responsável (2.1.2) e nenhuma
 * forma de saber a quem.
 */
export async function listarMembros(
  usuario: UsuarioAutenticado,
  projetoId: number,
): Promise<MembroDoProjeto[]> {
  if (!(await usuarioAcessaProjeto(usuario, projetoId))) {
    throw new ErroPermissao('Você não tem acesso a este projeto.');
  }
  return projetoRepository.listarMembros(projetoId);
}
