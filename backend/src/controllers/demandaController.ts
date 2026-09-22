/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/demandaController.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Rotas de gerenciamento de demandas (escopo 2.2.8). Converte o corpo
 *            da requisição nos tipos do domínio, recusando o que for inválido, e
 *            repassa ao demandaService - que é onde as regras são aplicadas.
 */

import type { Request, Response } from 'express';
import { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import type { EdicaoDemanda, NovaDemanda } from '../domain/tipos.js';
import { usuarioDaRequisicao } from '../middlewares/autenticacao.js';
import {
  dataOpcional,
  idObrigatorio,
  idOpcional,
  textoObrigatorio,
  textoOpcional,
  valorDeEnum,
} from '../middlewares/validacao.js';
import * as demandaService from '../services/demandaService.js';
import { ErroValidacao } from '../utils/erros.js';

/** Limites iguais aos de database/schema.sql. */
const TAMANHO_TITULO = 160;
const TAMANHO_DESCRICAO = 5000;

function corpoDe(req: Request): Record<string, unknown> {
  const corpo: unknown = req.body;
  return corpo !== null && typeof corpo === 'object' ? (corpo as Record<string, unknown>) : {};
}

function idDaRota(req: Request): number {
  return idObrigatorio(req.params.id, 'id');
}

/** POST /api/demandas */
export async function criar(req: Request, res: Response): Promise<void> {
  const corpo = corpoDe(req);

  // 2.2.3: "Ao ser criada, toda demanda deverá iniciar automaticamente com o
  // status Aberta." Recusar o campo deixa isso explícito para quem chama a API.
  if ('status' in corpo) {
    throw new ErroValidacao('O status não pode ser informado no cadastro: toda demanda nasce Aberta.');
  }

  const dados: NovaDemanda = {
    projetoId: idObrigatorio(corpo.projetoId, 'projetoId'),
    titulo: textoObrigatorio(corpo.titulo, 'titulo', TAMANHO_TITULO),
    descricao: textoOpcional(corpo.descricao, 'descricao', TAMANHO_DESCRICAO) ?? null,
    tipo: valorDeEnum(corpo.tipo, TipoDemanda, 'tipo'),
    // Sem prioridade informada, vale o mesmo padrão da coluna no banco.
    prioridade:
      corpo.prioridade === undefined ? Prioridade.MEDIA : valorDeEnum(corpo.prioridade, Prioridade, 'prioridade'),
    // 2.2.5: o responsável pode ficar em branco na criação.
    responsavelId: idOpcional(corpo.responsavelId, 'responsavelId') ?? null,
    prazoFinalizacao: dataOpcional(corpo.prazoFinalizacao, 'prazoFinalizacao') ?? null,
  };

  const demanda = await demandaService.criar(usuarioDaRequisicao(req), dados);
  res.status(201).location(`/api/demandas/${demanda.id}`).json(demanda);
}

/** GET /api/demandas/:id */
export async function buscar(req: Request, res: Response): Promise<void> {
  res.json(await demandaService.buscar(usuarioDaRequisicao(req), idDaRota(req)));
}

/**
 * Campos que têm rota própria. Aceitá-los calados no PUT seria pior que recusá-los:
 * a tela mandaria a prioridade nova, receberia 200 e nada mudaria.
 */
const CAMPOS_COM_ROTA_PROPRIA: Record<string, string> = {
  status: 'PATCH /api/demandas/:id/status',
  prioridade: 'PATCH /api/demandas/:id/prioridade',
  responsavelId: 'PATCH /api/demandas/:id/responsavel',
};

/** PUT /api/demandas/:id - título, descrição, tipo e prazo. */
export async function editar(req: Request, res: Response): Promise<void> {
  const id = idDaRota(req);
  const corpo = corpoDe(req);

  for (const [campo, rota] of Object.entries(CAMPOS_COM_ROTA_PROPRIA)) {
    if (campo in corpo) throw new ErroValidacao(`O campo "${campo}" não é alterado por aqui. Use ${rota}.`);
  }
  if ('projetoId' in corpo) {
    throw new ErroValidacao('O projeto de uma demanda não pode ser alterado.');
  }

  const alteracoes: EdicaoDemanda = {};
  if (corpo.titulo !== undefined) alteracoes.titulo = textoObrigatorio(corpo.titulo, 'titulo', TAMANHO_TITULO);
  if (corpo.descricao !== undefined) {
    alteracoes.descricao = textoOpcional(corpo.descricao, 'descricao', TAMANHO_DESCRICAO) ?? null;
  }
  if (corpo.tipo !== undefined) alteracoes.tipo = valorDeEnum(corpo.tipo, TipoDemanda, 'tipo');
  if (corpo.prazoFinalizacao !== undefined) {
    alteracoes.prazoFinalizacao = dataOpcional(corpo.prazoFinalizacao, 'prazoFinalizacao') ?? null;
  }

  if (Object.keys(alteracoes).length === 0) {
    throw new ErroValidacao('Informe ao menos um campo para alterar: titulo, descricao, tipo ou prazoFinalizacao.');
  }

  res.json(await demandaService.editar(usuarioDaRequisicao(req), id, alteracoes));
}

/** PATCH /api/demandas/:id/status */
export async function alterarStatus(req: Request, res: Response): Promise<void> {
  const status = valorDeEnum(corpoDe(req).status, StatusDemanda, 'status');
  res.json(await demandaService.alterarStatus(usuarioDaRequisicao(req), idDaRota(req), status));
}

/** PATCH /api/demandas/:id/responsavel - `null` remove o responsável. */
export async function alterarResponsavel(req: Request, res: Response): Promise<void> {
  const corpo = corpoDe(req);
  if (!('responsavelId' in corpo)) {
    throw new ErroValidacao('Informe o campo "responsavelId" (ou null, para remover o responsável).');
  }
  const responsavelId = idOpcional(corpo.responsavelId, 'responsavelId') ?? null;
  res.json(await demandaService.alterarResponsavel(usuarioDaRequisicao(req), idDaRota(req), responsavelId));
}

/** PATCH /api/demandas/:id/prioridade */
export async function alterarPrioridade(req: Request, res: Response): Promise<void> {
  const prioridade = valorDeEnum(corpoDe(req).prioridade, Prioridade, 'prioridade');
  res.json(await demandaService.alterarPrioridade(usuarioDaRequisicao(req), idDaRota(req), prioridade));
}

/** POST /api/demandas/:id/cancelar - substitui o DELETE, que o escopo proíbe (2.2.8). */
export async function cancelar(req: Request, res: Response): Promise<void> {
  res.json(await demandaService.cancelar(usuarioDaRequisicao(req), idDaRota(req)));
}
