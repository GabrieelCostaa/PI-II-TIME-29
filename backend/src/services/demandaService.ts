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
import { validarPrazoFinalizacao } from '../integrations/feriadosApi.js';
import * as demandaRepository from '../repositories/demandaRepository.js';
import type { NovaDemanda } from '../repositories/demandaRepository.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';
import { dataDoCalendarioValida } from '../utils/datas.js';
import { ErroAplicacao, ErroPermissao, ErroValidacao } from '../utils/erros.js';

export async function listarDemandas(usuario: UsuarioAutenticado, filtros: FiltrosDemanda) {
  const projetosPermitidos = enxergaTodosOsProjetos(usuario.perfil)
    ? ('todos' as const)
    : await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);

  return demandaRepository.listar(filtros, projetosPermitidos);
}

/**
 * GET /demandas/:id - usado pela tela de Cadastro/Edição para carregar a
 * demanda que vai ser editada. Fora do escopo do usuário responde 404, igual a
 * uma demanda inexistente: Líder/Membro não devem nem descobrir que existe
 * uma demanda com esse id num projeto ao qual não estão vinculados.
 */
export async function obterDemanda(usuario: UsuarioAutenticado, id: number): Promise<DemandaDetalhada> {
  const demanda = await demandaRepository.buscarPorId(id);
  const naoEncontrada = new ErroAplicacao('Demanda não encontrada.', 404);
  if (!demanda) throw naoEncontrada;

  if (!enxergaTodosOsProjetos(usuario.perfil)) {
    const vinculados = await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);
    if (!vinculados.includes(demanda.projetoId)) throw naoEncontrada;
  }

  return demanda;
}

// ---------------------------------------------------------------------------
// POST /demandas - cadastro de demanda (Matheus Milanez, @milanez8)
// ---------------------------------------------------------------------------

/** Dados do cadastro depois da validação de formato feita pelo controller. */
export type DadosCadastroDemanda = Omit<NovaDemanda, 'criadoPorId'>;

/** Data de hoje no formato AAAA-MM-DD, no fuso do servidor. */
function hoje(): string {
  return new Date().toLocaleDateString('sv-SE');
}

export async function criarDemanda(
  usuario: UsuarioAutenticado,
  dados: DadosCadastroDemanda,
): Promise<DemandaDetalhada> {
  // Projeto precisa existir.
  if (!(await demandaRepository.projetoExiste(dados.projetoId))) {
    throw new ErroValidacao('O projeto informado não existe.');
  }

  // Líder só cadastra em projeto ao qual está vinculado (2.1.2). Admin cadastra em qualquer um.
  if (!enxergaTodosOsProjetos(usuario.perfil)) {
    const vinculados = await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);
    if (!vinculados.includes(dados.projetoId)) {
      throw new ErroPermissao('Você só pode cadastrar demandas nos projetos aos quais está vinculado.');
    }
  }

  // Responsável é opcional, mas se vier precisa existir.
  if (dados.responsavelId !== null && !(await demandaRepository.usuarioExiste(dados.responsavelId))) {
    throw new ErroValidacao('O responsável informado não existe.');
  }

  // Prazo é opcional. Se vier: data real, não anterior a hoje (mesma regra da tela)
  // e não pode ser feriado nacional (API externa, 2.2.5).
  if (dados.prazoFinalizacao !== null) {
    if (!dataDoCalendarioValida(dados.prazoFinalizacao)) {
      throw new ErroValidacao('Prazo de finalização inválido. Use uma data real no formato AAAA-MM-DD.');
    }
    if (dados.prazoFinalizacao < hoje()) {
      throw new ErroValidacao('O prazo de finalização não pode ser anterior à data de hoje.');
    }
    await validarPrazoFinalizacao(dados.prazoFinalizacao);
  }

  return demandaRepository.inserir({ ...dados, criadoPorId: usuario.id });
}
