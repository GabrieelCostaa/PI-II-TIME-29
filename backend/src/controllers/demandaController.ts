/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/demandaController.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Coautor: Matheus Milanez (@milanez8) - acrescentou a função `criar`
 *          (POST /demandas, escopo 2.2.5).
 * Descrição: GET /demandas (issue #15, docs/API.md). Camada fina: lê a query
 *            string, valida contra os enums do domínio e devolve a resposta no
 *            formato { total, pagina, itens } combinado com o time.
 *            POST /demandas: valida o formato do corpo e repassa ao service;
 *            status e datas são sempre definidos pelo servidor (2.2.3).
 */

import type { NextFunction, Request, Response } from 'express';
import { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import type { FiltrosDemanda } from '../domain/tipos.js';
import { idObrigatorio, textoObrigatorio, valorDeEnum } from '../middlewares/validacao.js';
import * as demandaService from '../services/demandaService.js';
import { ErroValidacao } from '../utils/erros.js';

const OPCOES_ORDENACAO = ['prioridade', 'criadoEm', 'prazoFinalizacao', 'status'] as const;

/**
 * Aceita só os campos de ordenação previstos no contrato da API; qualquer outro valor
 * é ignorado e vale a ordenação padrão. Isso impede que texto da URL chegue ao ORDER
 * BY do SQL.
 */
function paraOrdenacao(valor: unknown): FiltrosDemanda['ordenarPor'] {
  return typeof valor === 'string' && (OPCOES_ORDENACAO as readonly string[]).includes(valor)
    ? (valor as FiltrosDemanda['ordenarPor'])
    : undefined;
}

/**
 * Converte um parâmetro da URL (ex.: ?pagina=2) em inteiro positivo, ou undefined se
 * não for um.
 */
function paraNumeroPositivo(valor: unknown): number | undefined {
  if (valor === undefined) return undefined;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : undefined;
}

/**
 * GET /demandas - lê os filtros, a busca, a ordenação e a paginação da URL (escopo
 * 2.3), valida cada um e devolve { total, pagina, itens }.
 */
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query;

    const filtros: FiltrosDemanda = {
      status: query.status ? valorDeEnum(query.status, StatusDemanda, 'status') : undefined,
      prioridade: query.prioridade
        ? valorDeEnum(query.prioridade, Prioridade, 'prioridade')
        : undefined,
      tipo: query.tipo ? valorDeEnum(query.tipo, TipoDemanda, 'tipo') : undefined,
      // "SEM_RESPONSAVEL" é o valor que o seletor da tela de Listagem usa
      // para encontrar demandas ainda não atribuídas (escopo 2.2.5) - não dá
      // pra pedir isso com um id numérico comum.
      semResponsavel: query.responsavelId === 'SEM_RESPONSAVEL',
      responsavelId:
        query.responsavelId === 'SEM_RESPONSAVEL' ? undefined : paraNumeroPositivo(query.responsavelId),
      projetoId: paraNumeroPositivo(query.projetoId),
      busca: typeof query.q === 'string' && query.q.trim() !== '' ? query.q : undefined,
      ordenarPor: paraOrdenacao(query.ordenarPor),
      ordem: query.ordem === 'asc' ? 'asc' : 'desc',
      pagina: paraNumeroPositivo(query.pagina) ?? 1,
      tamanhoPagina: paraNumeroPositivo(query.tamanhoPagina),
    };

    // req.usuario existe sempre aqui: a rota passa pelo middleware `autenticar`
    // antes deste controller (ver routes/index.ts) e ele lança 401 se faltar.
    const { itens, total } = await demandaService.listarDemandas(req.usuario!, filtros);

    res.json({ total, pagina: filtros.pagina, itens });
  } catch (erro) {
    next(erro);
  }
}

// ---------------------------------------------------------------------------
// POST /demandas - cadastro de demanda (Matheus Milanez, @milanez8)
// ---------------------------------------------------------------------------

const TITULO_MAX = 160; // mesmo limite da coluna `titulo` (schema.sql) e da tela

/** Campo opcional: ausente, null ou texto vazio viram null. */
function opcional(valor: unknown): unknown {
  return valor === undefined || valor === null || valor === '' ? null : valor;
}

/**
 * POST /demandas - valida o formato de cada campo do cadastro e repassa ao
 * demandaService, que aplica as regras de negócio (projeto, responsável, feriado).
 * Responde 201 com a demanda criada.
 */
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const corpo: Record<string, unknown> = req.body ?? {};

    const responsavel = opcional(corpo.responsavelId);
    const prazo = opcional(corpo.prazoFinalizacao);
    if (prazo !== null && typeof prazo !== 'string') {
      throw new ErroValidacao('Prazo de finalização inválido. Use o formato AAAA-MM-DD.');
    }

    // status, criadoEm e atualizadoEm que vierem no corpo são ignorados de propósito.
    const demanda = await demandaService.criarDemanda(req.usuario!, {
      projetoId: idObrigatorio(corpo.projetoId, 'projetoId'),
      titulo: textoObrigatorio(corpo.titulo, 'titulo', TITULO_MAX),
      descricao: textoObrigatorio(corpo.descricao, 'descricao', 5000),
      tipo: valorDeEnum(corpo.tipo, TipoDemanda, 'tipo'),
      prioridade: valorDeEnum(corpo.prioridade, Prioridade, 'prioridade'),
      responsavelId: responsavel === null ? null : idObrigatorio(responsavel, 'responsavelId'),
      prazoFinalizacao: prazo,
    });

    res.status(201).json(demanda);
  } catch (erro) {
    next(erro);
  }
}
