/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/dashboardService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Alves Kusuki de Almeida - RA 26007007 (@matheuskusukii) -
 *          repassa a janela de dias (?dias) para o repositório.
 * Descrição: Regra de negócio do resumo da tela inicial (issue #15, escopo
 *            2.4). Mesmo recorte por projeto de demandaService.
 */

import { enxergaTodosOsProjetos } from '../domain/permissoes.js';
import type { ResumoDashboard } from '../domain/tipos.js';
import * as dashboardRepository from '../repositories/dashboardRepository.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';

export async function obterResumo(
  usuario: UsuarioAutenticado,
  janelaDias?: number,
): Promise<ResumoDashboard> {
  const projetosPermitidos = enxergaTodosOsProjetos(usuario.perfil)
    ? ('todos' as const)
    : await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);

  return dashboardRepository.obterResumo(projetosPermitidos, janelaDias);
}
