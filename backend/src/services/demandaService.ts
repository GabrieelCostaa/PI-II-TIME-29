/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/demandaService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Regras de negócio das demandas - cadastrar, visualizar, editar,
 *            atualizar status, atribuir responsável, alterar prioridade e
 *            cancelar (escopo 2.2.8).
 *
 *            Toda alteração percorre o mesmo caminho, em alterar():
 *              1. o usuário precisa enxergar o projeto da demanda (2.1.2, 2.1.3);
 *              2. a linha da demanda é travada dentro de uma transação;
 *              3. a regra é conferida contra o estado ATUAL, já travado -
 *                 máquina de estados (domain/transicoes.ts) e perfil;
 *              4. a demanda e o histórico (2.2.7) são gravados juntos.
 *            Se qualquer passo falhar, nada é gravado.
 *
 *            As regras em si moram em domain/. Este arquivo decide QUANDO
 *            aplicá-las - nunca as reescreve.
 */

import { emTransacao } from '../config/database.js';
import {
  CampoHistorico,
  PerfilUsuario,
  Prioridade,
  ROTULOS_PERFIL,
  ROTULOS_STATUS,
  StatusDemanda,
} from '../domain/enums.js';
import { motivoTransicaoInvalida, perfilPodeTransicionar, transicaoEhValida } from '../domain/transicoes.js';
import type {
  DemandaDetalhada,
  EdicaoDemanda,
  NovaDemanda,
  NovoRegistroHistorico,
  Usuario,
  UsuarioAutenticado,
} from '../domain/tipos.js';
import { validarPrazoFinalizacao } from '../integrations/feriadosApi.js';
import * as demandaRepository from '../repositories/demandaRepository.js';
import type { CamposAtualizaveis } from '../repositories/demandaRepository.js';
import * as historicoRepository from '../repositories/historicoRepository.js';
import * as projetoRepository from '../repositories/projetoRepository.js';
import * as usuarioRepository from '../repositories/usuarioRepository.js';
import { ErroConflito, ErroNaoEncontrado, ErroPermissao, ErroValidacao } from '../utils/erros.js';
import * as projetoService from './projetoService.js';

/** Uma alteração: o que muda na tabela `demandas` e o que o histórico registra. */
interface Mudanca {
  campos: CamposAtualizaveis;
  registro: NovoRegistroHistorico;
}

/* ------------------------------------------------------------------------
 * Apoio
 * ------------------------------------------------------------------------ */

/**
 * Concluída e Cancelada são estados finais: a demanda deixa de ser editável. É a
 * mesma lógica do cancelamento, que o escopo só permite "desde que a demanda ainda
 * não esteja concluída" (2.2.4). Comentar continua possível.
 */
function garantirNaoEncerrada(demanda: DemandaDetalhada): void {
  if (demanda.status === StatusDemanda.CONCLUIDA || demanda.status === StatusDemanda.CANCELADA) {
    throw new ErroConflito(
      `A demanda está ${ROTULOS_STATUS[demanda.status]} e não pode mais ser alterada.`,
    );
  }
}

/**
 * Prepara um texto para as colunas valor_anterior/valor_novo, que têm 255
 * caracteres. Só a descrição chega a esse tamanho; ela é cortada com reticências
 * em vez de fazer a alteração inteira falhar. Array.from conta caracteres de
 * verdade, sem partir um emoji ao meio.
 */
function paraHistorico(texto: string | null): string | null {
  if (texto === null) return null;
  const caracteres = Array.from(texto);
  return caracteres.length <= 255 ? texto : `${caracteres.slice(0, 254).join('')}…`;
}

/**
 * O responsável precisa existir, estar ativo e ser integrante do projeto da
 * demanda. Sem a última regra, um Membro poderia ser responsável por uma demanda
 * de um projeto que ele nem consegue ver (2.1.3).
 */
async function validarResponsavel(projetoId: number, responsavelId: number): Promise<Usuario> {
  const responsavel = await usuarioRepository.buscarPorId(responsavelId);
  if (!responsavel || !responsavel.ativo) {
    throw new ErroValidacao('Responsável não encontrado ou inativo.');
  }
  if (!(await projetoRepository.usuarioEstaVinculado(projetoId, responsavelId))) {
    throw new ErroValidacao('O responsável precisa ser integrante do projeto da demanda.');
  }
  return responsavel;
}

async function recarregar(id: number): Promise<DemandaDetalhada> {
  const demanda = await demandaRepository.buscarPorId(id);
  if (!demanda) throw new ErroNaoEncontrado('Demanda', true);
  return demanda;
}

/**
 * Executa uma alteração com a demanda travada, numa transação única. `calcular`
 * recebe o estado atual e devolve as mudanças - ou lança erro se a regra não
 * permitir, e aí nada é gravado. Sem mudanças, não há UPDATE nem histórico.
 */
async function alterar(
  usuario: UsuarioAutenticado,
  id: number,
  calcular: (atual: DemandaDetalhada) => Mudanca[],
): Promise<DemandaDetalhada> {
  await emTransacao(async (conexao) => {
    const atual = await demandaRepository.travarParaAlteracao(conexao, id);
    if (!atual) throw new ErroNaoEncontrado('Demanda', true);

    const mudancas = calcular(atual);
    if (mudancas.length === 0) return;

    const campos = mudancas.reduce<CamposAtualizaveis>((todos, m) => ({ ...todos, ...m.campos }), {});
    await demandaRepository.atualizar(conexao, id, campos);
    await historicoRepository.registrar(conexao, id, usuario.id, mudancas.map((m) => m.registro));
  });
  return recarregar(id);
}

/* ------------------------------------------------------------------------
 * Operações - escopo 2.2.8
 * ------------------------------------------------------------------------ */

/**
 * Detalhes de uma demanda. Demanda inexistente e demanda de um projeto que o
 * usuário não enxerga recebem o mesmo 404 - pelo mesmo motivo explicado em
 * projetoService.garantirAcessoAoProjeto.
 */
export async function buscar(usuario: UsuarioAutenticado, id: number): Promise<DemandaDetalhada> {
  const demanda = await demandaRepository.buscarPorId(id);
  if (!demanda || !(await projetoService.podeVerProjeto(usuario, demanda.projetoId))) {
    throw new ErroNaoEncontrado('Demanda', true);
  }
  return demanda;
}

/** Cadastra uma demanda. Ela nasce ABERTA (2.2.3) e o histórico registra a criação. */
export async function criar(usuario: UsuarioAutenticado, dados: NovaDemanda): Promise<DemandaDetalhada> {
  // O Líder só cria demandas nos projetos aos quais está vinculado (2.1.2).
  await projetoService.garantirAcessoAoProjeto(usuario, dados.projetoId);
  if (dados.responsavelId !== null) await validarResponsavel(dados.projetoId, dados.responsavelId);

  // A consulta à API externa de feriados (2.2.5) acontece ANTES de abrir a
  // transação: esperar a resposta da rede com uma transação aberta prenderia uma
  // conexão do banco sem necessidade.
  await validarPrazoFinalizacao(dados.prazoFinalizacao);

  const id = await emTransacao(async (conexao) => {
    const novoId = await demandaRepository.inserir(conexao, dados, usuario.id);
    await historicoRepository.registrar(conexao, novoId, usuario.id, [
      { campo: CampoHistorico.CRIACAO, valorAnterior: null, valorNovo: StatusDemanda.ABERTA },
    ]);
    return novoId;
  });
  return recarregar(id);
}

/** Edita título, descrição, tipo e prazo. Cada campo que mudar vira um registro no histórico. */
export async function editar(
  usuario: UsuarioAutenticado,
  id: number,
  alteracoes: EdicaoDemanda,
): Promise<DemandaDetalhada> {
  const antes = await buscar(usuario, id);
  garantirNaoEncerrada(antes);

  // Só consulta a API de feriados se o prazo realmente mudar. A tela de edição
  // reenvia todos os campos: sem esta condição, corrigir uma letra do título
  // falharia sempre que a BrasilAPI estivesse fora do ar.
  const prazoMuda =
    alteracoes.prazoFinalizacao !== undefined && alteracoes.prazoFinalizacao !== antes.prazoFinalizacao;
  if (prazoMuda) await validarPrazoFinalizacao(alteracoes.prazoFinalizacao);

  return alterar(usuario, id, (atual) => {
    garantirNaoEncerrada(atual);
    const mudancas: Mudanca[] = [];

    if (alteracoes.titulo !== undefined && alteracoes.titulo !== atual.titulo) {
      mudancas.push({
        campos: { titulo: alteracoes.titulo },
        registro: { campo: CampoHistorico.TITULO, valorAnterior: atual.titulo, valorNovo: alteracoes.titulo },
      });
    }
    if (alteracoes.descricao !== undefined && alteracoes.descricao !== atual.descricao) {
      mudancas.push({
        campos: { descricao: alteracoes.descricao },
        registro: {
          campo: CampoHistorico.DESCRICAO,
          valorAnterior: paraHistorico(atual.descricao),
          valorNovo: paraHistorico(alteracoes.descricao),
        },
      });
    }
    if (alteracoes.tipo !== undefined && alteracoes.tipo !== atual.tipo) {
      mudancas.push({
        campos: { tipo: alteracoes.tipo },
        registro: { campo: CampoHistorico.TIPO, valorAnterior: atual.tipo, valorNovo: alteracoes.tipo },
      });
    }
    if (alteracoes.prazoFinalizacao !== undefined && alteracoes.prazoFinalizacao !== atual.prazoFinalizacao) {
      mudancas.push({
        campos: { prazoFinalizacao: alteracoes.prazoFinalizacao },
        registro: {
          campo: CampoHistorico.PRAZO_FINALIZACAO,
          valorAnterior: atual.prazoFinalizacao,
          valorNovo: alteracoes.prazoFinalizacao,
        },
      });
    }
    return mudancas;
  });
}

/**
 * Muda o status pela máquina de estados do escopo (2.2.4). A ordem das checagens
 * importa: primeiro a regra do fluxo, que vale para todos; depois o que o perfil
 * pode fazer dentro dele; por fim, a regra própria do Membro da Equipe.
 */
export async function alterarStatus(
  usuario: UsuarioAutenticado,
  id: number,
  novoStatus: StatusDemanda,
): Promise<DemandaDetalhada> {
  await buscar(usuario, id);

  return alterar(usuario, id, (atual) => {
    const de = atual.status;

    if (!transicaoEhValida(de, novoStatus)) {
      throw new ErroConflito(motivoTransicaoInvalida(de, novoStatus));
    }
    if (!perfilPodeTransicionar(usuario.perfil, de, novoStatus)) {
      throw new ErroPermissao(
        `${ROTULOS_PERFIL[usuario.perfil]} não pode mover a demanda de ` +
          `${ROTULOS_STATUS[de]} para ${ROTULOS_STATUS[novoStatus]}.`,
      );
    }
    // 2.1.3: o Membro atualiza o andamento das demandas "atribuídas a ele".
    if (usuario.perfil === PerfilUsuario.MEMBRO_EQUIPE && atual.responsavelId !== usuario.id) {
      throw new ErroPermissao('Você só pode alterar o status de demandas atribuídas a você.');
    }

    // O cancelamento fica registrado como CANCELAMENTO, e não como uma mudança
    // de status comum, para que o histórico o destaque (2.2.7).
    const campo = novoStatus === StatusDemanda.CANCELADA ? CampoHistorico.CANCELAMENTO : CampoHistorico.STATUS;
    return [{ campos: { status: novoStatus }, registro: { campo, valorAnterior: de, valorNovo: novoStatus } }];
  });
}

/**
 * Cancela a demanda - o que em outros sistemas seria um DELETE. A demanda continua
 * no banco, com todo o histórico (2.2.8). É a mesma transição de alterarStatus.
 */
export async function cancelar(usuario: UsuarioAutenticado, id: number): Promise<DemandaDetalhada> {
  return alterarStatus(usuario, id, StatusDemanda.CANCELADA);
}

/** Atribui, troca ou remove (null) o responsável. */
export async function alterarResponsavel(
  usuario: UsuarioAutenticado,
  id: number,
  responsavelId: number | null,
): Promise<DemandaDetalhada> {
  const demanda = await buscar(usuario, id);
  const novo = responsavelId === null ? null : await validarResponsavel(demanda.projetoId, responsavelId);

  return alterar(usuario, id, (atual) => {
    garantirNaoEncerrada(atual);
    if (atual.responsavelId === responsavelId) return [];

    return [
      {
        campos: { responsavelId },
        // O histórico guarda o NOME, não o id: ele é um retrato do momento da
        // alteração e precisa continuar legível mesmo que o cadastro mude depois.
        registro: {
          campo: CampoHistorico.RESPONSAVEL,
          valorAnterior: atual.responsavelNome,
          valorNovo: novo?.nome ?? null,
        },
      },
    ];
  });
}

export async function alterarPrioridade(
  usuario: UsuarioAutenticado,
  id: number,
  prioridade: Prioridade,
): Promise<DemandaDetalhada> {
  await buscar(usuario, id);

  return alterar(usuario, id, (atual) => {
    garantirNaoEncerrada(atual);
    if (atual.prioridade === prioridade) return [];

    return [
      {
        campos: { prioridade },
        registro: { campo: CampoHistorico.PRIORIDADE, valorAnterior: atual.prioridade, valorNovo: prioridade },
      },
    ];
  });
}
