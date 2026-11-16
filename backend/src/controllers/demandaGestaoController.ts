/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/demandaGestaoController.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Camada HTTP da gestão de demandas (docs/API.md): detalhes,
 *            edição, status, responsável, prioridade e cancelamento. Só valida
 *            o FORMATO do que chegou e repassa ao service, onde ficam as regras.
 */

import type { NextFunction, Request, Response } from 'express';
import { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import { idObrigatorio, textoObrigatorio, valorDeEnum } from '../middlewares/validacao.js';
import * as gestaoService from '../services/demandaGestaoService.js';
import type { DadosEdicao } from '../services/demandaGestaoService.js';
import { ErroValidacao } from '../utils/erros.js';

const TITULO_MAX = 160; // mesmo limite da coluna `titulo` (schema.sql)

/** Lê o :id da URL como identificador válido (400 se não for). */
function idDaRota(req: Request): number {
  return idObrigatorio(req.params.id, 'id');
}

/** GET /demandas/:id */
export async function obter(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await gestaoService.obterDemanda(req.usuario!, idDaRota(req)));
  } catch (erro) {
    next(erro);
  }
}

/** PUT /demandas/:id - só os campos enviados são considerados. */
export async function editar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = idDaRota(req);
    const corpo: Record<string, unknown> = req.body ?? {};
    const dados: DadosEdicao = {};

    if (corpo.titulo !== undefined) dados.titulo = textoObrigatorio(corpo.titulo, 'titulo', TITULO_MAX);
    if (corpo.descricao !== undefined) {
      dados.descricao = textoObrigatorio(corpo.descricao, 'descricao', 5000);
    }
    if (corpo.tipo !== undefined) dados.tipo = valorDeEnum(corpo.tipo, TipoDemanda, 'tipo');
    if (corpo.prazoFinalizacao !== undefined) {
      const prazo = corpo.prazoFinalizacao;
      if (prazo === null || prazo === '') {
        dados.prazoFinalizacao = null;
      } else if (typeof prazo === 'string') {
        dados.prazoFinalizacao = prazo;
      } else {
        throw new ErroValidacao('Prazo de finalização inválido. Use o formato AAAA-MM-DD.');
      }
    }
    if (Object.keys(dados).length === 0) {
      throw new ErroValidacao('Envie ao menos um campo para alterar: titulo, descricao, tipo ou prazoFinalizacao.');
    }

    res.json(await gestaoService.editarDemanda(req.usuario!, id, dados));
  } catch (erro) {
    next(erro);
  }
}

/** PATCH /demandas/:id/status */
export async function alterarStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const status = valorDeEnum(req.body?.status, StatusDemanda, 'status');
    res.json(await gestaoService.alterarStatus(req.usuario!, idDaRota(req), status));
  } catch (erro) {
    next(erro);
  }
}

/** PATCH /demandas/:id/responsavel - `null` remove o responsável. */
export async function alterarResponsavel(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bruto: unknown = req.body?.responsavelId;
    if (bruto === undefined) throw new ErroValidacao('O campo "responsavelId" é obrigatório (use null para remover).');
    const responsavelId = bruto === null ? null : idObrigatorio(bruto, 'responsavelId');
    res.json(await gestaoService.alterarResponsavel(req.usuario!, idDaRota(req), responsavelId));
  } catch (erro) {
    next(erro);
  }
}

/** PATCH /demandas/:id/prioridade */
export async function alterarPrioridade(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const prioridade = valorDeEnum(req.body?.prioridade, Prioridade, 'prioridade');
    res.json(await gestaoService.alterarPrioridade(req.usuario!, idDaRota(req), prioridade));
  } catch (erro) {
    next(erro);
  }
}

/** POST /demandas/:id/cancelar - cancelamento lógico (nunca DELETE). */
export async function cancelar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await gestaoService.cancelarDemanda(req.usuario!, idDaRota(req)));
  } catch (erro) {
    next(erro);
  }
}