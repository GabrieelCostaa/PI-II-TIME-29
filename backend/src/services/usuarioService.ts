/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/usuarioService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GET /usuarios (docs/API.md) - apenas Administrador, usado para
 *            preencher o seletor de responsável no cadastro de demandas.
 */

import { Acao, perfilPode } from '../domain/permissoes.js';
import * as usuarioRepository from '../repositories/usuarioRepository.js';
import { ErroPermissao } from '../utils/erros.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';

/** Lista todos os usuários - permitido apenas ao Administrador (escopo 2.1.1). */
export async function listarUsuarios(usuario: UsuarioAutenticado) {
  if (!perfilPode(usuario.perfil, Acao.VISUALIZAR_TODOS_USUARIOS)) {
    throw new ErroPermissao('Apenas o Administrador pode listar todos os usuários.');
  }
  return usuarioRepository.listarTodos();
}
