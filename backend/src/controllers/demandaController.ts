/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/demandaController.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GET /demandas (issue #15, docs/API.md). Camada fina: lê a query
 *            string, valida contra os enums do domínio e devolve a resposta no
 *            formato { total, pagina, itens } combinado com o time.
 */

import type { NextFunction, Request, Response } from 'express';
import { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import type { FiltrosDemanda } from '../domain/tipos.js';
import { valorDeEnum } from '../middlewares/validacao.js';
import * as demandaService from '../services/demandaService.js';

const OPCOES_ORDENACAO = ['prioridade', 'criadoEm', 'prazoFinalizacao', 'status'] as const;

function paraOrdenacao(valor: unknown): FiltrosDemanda['ordenarPor'] {
  return typeof valor === 'string' && (OPCOES_ORDENACAO as readonly string[]).includes(valor)
    ? (valor as FiltrosDemanda['ordenarPor'])
    : undefined;
}

function paraNumeroPositivo(valor: unknown): number | undefined {
  if (valor === undefined) return undefined;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : undefined;
}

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
