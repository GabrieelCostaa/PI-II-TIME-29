/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/middlewares/tratadorErros.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Tratamento central de erros. Todo erro lançado nos services chega
 *            aqui e vira uma resposta JSON de formato único, o que simplifica o
 *            tratamento no frontend.
 */

import type { NextFunction, Request, Response } from 'express';
import { ErroAplicacao, ErroNaoEncontrado } from '../utils/erros.js';

/** Rota inexistente - registrado DEPOIS de todas as rotas da aplicação. */
export function rotaNaoEncontrada(_req: Request, _res: Response, next: NextFunction): void {
  next(new ErroNaoEncontrado('Rota não encontrada.'));
}

/**
 * Último middleware da cadeia: converte os erros lançados nas camadas de baixo na
 * resposta JSON padrão { erro }, com o código HTTP de cada tipo de erro (400, 401,
 * 403, 404, 409). Erros inesperados viram 500 sem expor detalhes internos.
 */
export function tratadorErros(
  erro: Error,
  _req: Request,
  res: Response,
  // O Express só reconhece um handler como tratador de erros se ele declarar os
  // quatro parâmetros - por isso `next` existe mesmo sem ser usado.
  _next: NextFunction,
): void {
  if (erro instanceof ErroAplicacao) {
    res.status(erro.status).json({
      erro: erro.message,
      ...(erro.detalhes ? { detalhes: erro.detalhes } : {}),
    });
    return;
  }

  // Erro não previsto: registra no console para depuração e devolve uma mensagem
  // genérica, sem expor detalhes internos ao cliente.
  console.error('[erro não tratado]', erro);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
}
