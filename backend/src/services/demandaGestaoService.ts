/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/demandaGestaoService.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Regras de negócio da gestão de uma demanda já cadastrada
 *            (Reunião 5, item 3; escopo 2.1, 2.2.4, 2.2.5, 2.2.7 e 2.2.8):
 *            detalhes, edição, mudança de status, responsável, prioridade e
 *            cancelamento.
 *
 *            Toda regra mora AQUI, no backend - o frontend só esconde botões
 *            por conveniência; mesmo sem a tela, a API recusa o que o perfil
 *            não pode fazer.
 *
 *            Ordem das verificações em cada operação:
 *              1) demanda existe (404)            -> carregarComAcesso
 *              2) usuário enxerga o projeto (403) -> carregarComAcesso
 *              3) perfil pode executar a ação (403)
 *              4) dados/estado válidos (400 / 409)
 *              5) grava alteração + histórico na mesma transação
 */

import { CampoHistorico, Prioridade, StatusDemanda } from '../domain/enums.js';
import type { TipoDemanda } from '../domain/enums.js';
import { Acao, enxergaTodosOsProjetos, perfilPode } from '../domain/permissoes.js';
import {
  motivoTransicaoInvalida,
  perfilPodeTransicionar,
  transicaoEhValida,
} from '../domain/transicoes.js';
import type { DemandaDetalhada } from '../domain/tipos.js';
import { validarPrazoFinalizacao } from '../integrations/feriadosApi.js';
import type { UsuarioAutenticado } from '../middlewares/autenticacao.js';
import * as gestaoRepository from '../repositories/demandaGestaoRepository.js';
import type { Alteracao, NovoRegistroHistorico } from '../repositories/demandaGestaoRepository.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import { dataDoCalendarioValida } from '../utils/datas.js';
import { ErroAplicacao, ErroConflito, ErroPermissao, ErroValidacao } from '../utils/erros.js';

/** Campos editáveis em PUT /demandas/:id. `undefined` = campo não enviado. */
export interface DadosEdicao {
  titulo?: string;
  descricao?: string;
  tipo?: TipoDemanda;
  prazoFinalizacao?: string | null;
}

/** O histórico guarda até 255 caracteres (VARCHAR(255) em schema.sql). */
const LIMITE_HISTORICO = 255;

function paraHistorico(texto: string | null): string | null {
  if (texto === null) return null;
  return texto.length > LIMITE_HISTORICO ? `${texto.slice(0, LIMITE_HISTORICO - 1)}…` : texto;
}

/** Data de hoje (AAAA-MM-DD) no fuso do servidor - mesma regra do cadastro. */
function hoje(): string {
  return new Date().toLocaleDateString('sv-SE');
}

/** Garante que o perfil tem a permissão da ação (RBAC, domain/permissoes.ts). */
function exigir(usuario: UsuarioAutenticado, acao: Acao, mensagem: string): void {
  if (!perfilPode(usuario.perfil, acao)) throw new ErroPermissao(mensagem);
}

/**
 * Carrega a demanda e confirma que o usuário pode enxergá-la. Administrador vê
 * tudo; Líder e Membro só veem demandas dos projetos aos quais estão vinculados
 * (escopo 2.1.2 e 2.1.3). Exportada porque comentários e histórico reutilizam.
 */
export async function carregarComAcesso(
  usuario: UsuarioAutenticado,
  demandaId: number,
): Promise<DemandaDetalhada> {
  const demanda = await gestaoRepository.buscarPorId(demandaId);
  if (!demanda) throw demandaNaoEncontrada();

  if (!enxergaTodosOsProjetos(usuario.perfil)) {
    const vinculados = await projetoRepository.listarIdsVinculadosAoUsuario(usuario.id);
    if (!vinculados.includes(demanda.projetoId)) {
      throw new ErroPermissao('Você não tem acesso às demandas deste projeto.');
    }
  }
  return demanda;
}

/** 404 com a concordância correta ("Demanda não encontrada.") - ErroNaoEncontrado escreveria "encontrado". */
function demandaNaoEncontrada(): ErroAplicacao {
  return new ErroAplicacao('Demanda não encontrada.', 404);
}

/** Relê a demanda depois de gravar, para devolver o estado final ao cliente. */
async function relerDemanda(demandaId: number): Promise<DemandaDetalhada> {
  const atualizada = await gestaoRepository.buscarPorId(demandaId);
  if (!atualizada) throw demandaNaoEncontrada();
  return atualizada;
}

/** GET /demandas/:id */
export async function obterDemanda(
  usuario: UsuarioAutenticado,
  demandaId: number,
): Promise<DemandaDetalhada> {
  return carregarComAcesso(usuario, demandaId);
}

/**
 * PUT /demandas/:id - edita título, descrição, tipo e prazo (Administrador e
 * Líder). Só o que realmente mudou é gravado e vira registro de histórico.
 */
export async function editarDemanda(
  usuario: UsuarioAutenticado,
  demandaId: number,
  dados: DadosEdicao,
): Promise<DemandaDetalhada> {
  exigir(usuario, Acao.EDITAR_DEMANDA, 'Seu perfil não permite editar demandas.');
  const atual = await carregarComAcesso(usuario, demandaId);

  const alteracoes: Alteracao[] = [];
  const historico: NovoRegistroHistorico[] = [];

  if (dados.titulo !== undefined && dados.titulo !== atual.titulo) {
    alteracoes.push({ coluna: 'titulo', valor: dados.titulo });
    historico.push({
      campo: CampoHistorico.TITULO,
      valorAnterior: paraHistorico(atual.titulo),
      valorNovo: paraHistorico(dados.titulo),
    });
  }
  if (dados.descricao !== undefined && dados.descricao !== (atual.descricao ?? '')) {
    alteracoes.push({ coluna: 'descricao', valor: dados.descricao });
    historico.push({
      campo: CampoHistorico.DESCRICAO,
      valorAnterior: paraHistorico(atual.descricao),
      valorNovo: paraHistorico(dados.descricao),
    });
  }
  if (dados.tipo !== undefined && dados.tipo !== atual.tipo) {
    alteracoes.push({ coluna: 'tipo', valor: dados.tipo });
    historico.push({
      campo: CampoHistorico.TIPO,
      valorAnterior: atual.tipo,
      valorNovo: dados.tipo,
    });
  }
  if (dados.prazoFinalizacao !== undefined && dados.prazoFinalizacao !== atual.prazoFinalizacao) {
    const prazo = dados.prazoFinalizacao;
    if (prazo !== null) {
      // Mesmas regras do cadastro: data real, não anterior a hoje e NUNCA
      // feriado nacional (API externa -> 400, escopo 2.2.5).
      if (!dataDoCalendarioValida(prazo)) {
        throw new ErroValidacao('Prazo de finalização inválido. Use uma data real no formato AAAA-MM-DD.');
      }
      if (prazo < hoje()) {
        throw new ErroValidacao('O prazo de finalização não pode ser anterior à data de hoje.');
      }
      await validarPrazoFinalizacao(prazo);
    }
    alteracoes.push({ coluna: 'prazo_finalizacao', valor: prazo });
    historico.push({
      campo: CampoHistorico.PRAZO_FINALIZACAO,
      valorAnterior: atual.prazoFinalizacao,
      valorNovo: prazo,
    });
  }

  // Nada mudou: não grava nem polui o histórico.
  if (alteracoes.length === 0) return atual;

  await gravar(demandaId, usuario.id, alteracoes, historico);
  return relerDemanda(demandaId);
}

/**
 * PATCH /demandas/:id/status - valida a transição (domain/transicoes.ts) e a
 * permissão do perfil. Membro só move demanda atribuída a ELE.
 */
export async function alterarStatus(
  usuario: UsuarioAutenticado,
  demandaId: number,
  novoStatus: StatusDemanda,
): Promise<DemandaDetalhada> {
  // Cancelar tem regra e histórico próprios (CANCELAMENTO): mesmo caminho do POST /cancelar.
  if (novoStatus === StatusDemanda.CANCELADA) return cancelarDemanda(usuario, demandaId);

  const atual = await carregarComAcesso(usuario, demandaId);

  // 1) A transição existe no fluxo? (409 com a explicação da regra violada)
  if (!transicaoEhValida(atual.status, novoStatus)) {
    throw new ErroConflito(motivoTransicaoInvalida(atual.status, novoStatus));
  }

  // 2) O perfil pode executá-la? Concluir (Em revisão -> Concluída) e devolver
  // (Em revisão -> Em andamento) são do Líder/Administrador (2.1.3).
  if (!perfilPodeTransicionar(usuario.perfil, atual.status, novoStatus)) {
    throw new ErroPermissao('Seu perfil não permite esta mudança de status.');
  }

  // 3) Membro: apenas nas demandas atribuídas a ele (2.1.3).
  if (usuario.perfil === 'MEMBRO_EQUIPE' && atual.responsavelId !== usuario.id) {
    throw new ErroPermissao('Você só pode alterar o status de demandas atribuídas a você.');
  }

  const gravou = await gravar(
    demandaId,
    usuario.id,
    [{ coluna: 'status', valor: novoStatus }],
    [{ campo: CampoHistorico.STATUS, valorAnterior: atual.status, valorNovo: novoStatus }],
    atual.status,
  );
  if (!gravou) {
    // Outra pessoa mudou o status entre a leitura e a gravação.
    throw new ErroConflito('O status da demanda foi alterado por outra pessoa. Atualize a página.');
  }
  return relerDemanda(demandaId);
}

/** PATCH /demandas/:id/responsavel - `null` remove o responsável (Admin/Líder). */
export async function alterarResponsavel(
  usuario: UsuarioAutenticado,
  demandaId: number,
  responsavelId: number | null,
): Promise<DemandaDetalhada> {
  exigir(usuario, Acao.ATRIBUIR_RESPONSAVEL, 'Seu perfil não permite alterar o responsável.');
  const atual = await carregarComAcesso(usuario, demandaId);

  if (responsavelId === atual.responsavelId) return atual;

  let nomeNovo: string | null = null;
  if (responsavelId !== null) {
    nomeNovo = await gestaoRepository.buscarNomeDoUsuarioAtivo(responsavelId);
    if (nomeNovo === null) throw new ErroValidacao('O responsável informado não existe ou está inativo.');
  }

  await gravar(
    demandaId,
    usuario.id,
    [{ coluna: 'responsavel_id', valor: responsavelId }],
    // O histórico guarda o NOME (e não o id) para continuar legível mesmo que o cadastro mude.
    [
      {
        campo: CampoHistorico.RESPONSAVEL,
        valorAnterior: atual.responsavelNome,
        valorNovo: nomeNovo,
      },
    ],
  );
  return relerDemanda(demandaId);
}

/** PATCH /demandas/:id/prioridade (Admin/Líder). */
export async function alterarPrioridade(
  usuario: UsuarioAutenticado,
  demandaId: number,
  prioridade: Prioridade,
): Promise<DemandaDetalhada> {
  exigir(usuario, Acao.ALTERAR_PRIORIDADE, 'Seu perfil não permite alterar a prioridade.');
  const atual = await carregarComAcesso(usuario, demandaId);

  if (prioridade === atual.prioridade) return atual;

  await gravar(
    demandaId,
    usuario.id,
    [{ coluna: 'prioridade', valor: prioridade }],
    [{ campo: CampoHistorico.PRIORIDADE, valorAnterior: atual.prioridade, valorNovo: prioridade }],
  );
  return relerDemanda(demandaId);
}

/**
 * POST /demandas/:id/cancelar - cancelamento LÓGICO (escopo 2.2.8): o registro
 * continua no banco com status CANCELADA. Não existe DELETE no sistema.
 * Regra: qualquer status pode ser cancelado, exceto Concluída.
 */
export async function cancelarDemanda(
  usuario: UsuarioAutenticado,
  demandaId: number,
): Promise<DemandaDetalhada> {
  exigir(usuario, Acao.CANCELAR_DEMANDA, 'Seu perfil não permite cancelar demandas.');
  const atual = await carregarComAcesso(usuario, demandaId);

  if (!transicaoEhValida(atual.status, StatusDemanda.CANCELADA)) {
    throw new ErroConflito(motivoTransicaoInvalida(atual.status, StatusDemanda.CANCELADA));
  }

  const gravou = await gravar(
    demandaId,
    usuario.id,
    [{ coluna: 'status', valor: StatusDemanda.CANCELADA }],
    [
      {
        campo: CampoHistorico.CANCELAMENTO,
        valorAnterior: atual.status,
        valorNovo: StatusDemanda.CANCELADA,
      },
    ],
    atual.status,
  );
  if (!gravou) {
    throw new ErroConflito('O status da demanda foi alterado por outra pessoa. Atualize a página.');
  }
  return relerDemanda(demandaId);
}

/** Atalho para o repositório; lança 404 se a demanda sumiu no meio do caminho. */
async function gravar(
  demandaId: number,
  usuarioId: number,
  alteracoes: Alteracao[],
  historico: NovoRegistroHistorico[],
  statusEsperado?: StatusDemanda,
): Promise<boolean> {
  return gestaoRepository.aplicarAlteracoes({
    demandaId,
    usuarioId,
    alteracoes,
    historico,
    statusEsperado,
  });
}