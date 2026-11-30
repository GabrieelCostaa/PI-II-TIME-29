/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/demandaService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Milanez (@milanez8) - acrescentou `criarDemanda`
 *          (POST /demandas, escopo 2.2.5).
 * Descrição: Regra de negócio da listagem de demandas (issue #15, escopo 2.2.9
 *            e 2.3). O único recorte de permissão desta etapa é por projeto:
 *            Administrador enxerga tudo; Líder e Membro, só os projetos aos
 *            quais estão vinculados (domain/permissoes.ts).
 *            No cadastro, as validações daqui valem mesmo que a requisição não
 *            venha das telas: as checagens em JavaScript do frontend não
 *            substituem as do servidor.
 */

import { enxergaTodosOsProjetos } from '../domain/permissoes.js';
import type { DemandaDetalhada, FiltrosDemanda } from '../domain/tipos.js';
import * as demandaRepository from '../repositories/demandaRepository.js';
import type { NovaDemanda } from '../repositories/demandaRepository.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';
import { ErroPermissao, ErroValidacao } from '../utils/erros.js';
import { validarPrazo } from './prazoService.js';
import { usuarioAcessaProjeto } from './projetoService.js';

/** Listagem de demandas (escopo 2.2.9) limitada aos projetos que o usuário pode ver. */
export async function listarDemandas(usuario: UsuarioAutenticado, filtros: FiltrosDemanda) {
  const projetosPermitidos = enxergaTodosOsProjetos(usuario.perfil)
    ? ('todos' as const)
    : await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);

  return demandaRepository.listar(filtros, projetosPermitidos);
}

// ---------------------------------------------------------------------------
// POST /demandas - cadastro de demanda (Matheus Milanez, @milanez8)
// ---------------------------------------------------------------------------

/** Dados do cadastro depois da validação de formato feita pelo controller. */
export type DadosCadastroDemanda = Omit<NovaDemanda, 'criadoPorId'>;

/**
 * Cadastra a demanda depois de conferir as regras de negócio: perfil com permissão,
 * acesso ao projeto, responsável integrante do projeto e prazo válido (nem passado,
 * nem feriado). O status inicial é sempre Aberta (escopo 2.2.3).
 */
export async function criarDemanda(
  usuario: UsuarioAutenticado,
  dados: DadosCadastroDemanda,
): Promise<DemandaDetalhada> {
  // Projeto precisa existir.
  if (!(await demandaRepository.projetoExiste(dados.projetoId))) {
    throw new ErroValidacao('O projeto informado não existe.');
  }

  // Líder só cadastra em projeto ao qual está vinculado (2.1.2). Admin cadastra em qualquer um.
  if (!(await usuarioAcessaProjeto(usuario, dados.projetoId))) {
    throw new ErroPermissao('Você só pode cadastrar demandas nos projetos aos quais está vinculado.');
  }

  // Responsável é opcional, mas se vier precisa estar vinculado ao projeto:
  // quem está fora dele não enxergaria a demanda que recebeu (2.1.3).
  if (
    dados.responsavelId !== null &&
    !(await projetoRepository.buscarMembro(dados.projetoId, dados.responsavelId))
  ) {
    throw new ErroValidacao('O responsável informado não está vinculado ao projeto da demanda.');
  }

  // Prazo é opcional. Se vier, vale a mesma regra da edição (prazoService).
  if (dados.prazoFinalizacao !== null) await validarPrazo(dados.prazoFinalizacao);

  return demandaRepository.inserir({ ...dados, criadoPorId: usuario.id });
}
