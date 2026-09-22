/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/demandaService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Regra de negócio da listagem de demandas (issue #15, escopo 2.2.9
 *            e 2.3). O único recorte de permissão desta etapa é por projeto:
 *            Administrador enxerga tudo; Líder e Membro, só os projetos aos
 *            quais estão vinculados (domain/permissoes.ts).
 */

import { enxergaTodosOsProjetos } from '../domain/permissoes.js';
import type { FiltrosDemanda } from '../domain/tipos.js';
import * as demandaRepository from '../repositories/demandaRepository.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';

export async function listarDemandas(usuario: UsuarioAutenticado, filtros: FiltrosDemanda) {
  const projetosPermitidos = enxergaTodosOsProjetos(usuario.perfil)
    ? ('todos' as const)
    : await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);

  return demandaRepository.listar(filtros, projetosPermitidos);
}
