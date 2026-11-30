/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/controllers/feriadoController.ts
 * Autor: Matheus Kusuki (@matheuskusukii)
 * Descrição: Rota GET /feriados/verificar?data=AAAA-MM-DD (escopo 2.2.5).
 *            Diz se uma data é feriado nacional, usando a função
 *            consultarFeriado que já existe em integrations/feriadosApi.ts.
 */

import type { NextFunction, Request, Response } from 'express';
import { consultarFeriado } from '../integrations/feriadosApi.js';
import { dataDoCalendarioValida } from '../utils/datas.js';
import { ErroValidacao } from '../utils/erros.js';

/**
 * GET /feriados/verificar?data=AAAA-MM-DD - informa se a data é feriado nacional,
 * usando a API externa. A tela de cadastro usa para avisar antes de enviar o
 * formulário.
 */
export async function verificar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // A data vem na URL: /feriados/verificar?data=2026-12-25
    const data = req.query.data;

    // Se a data não foi enviada ou não existe no calendário, responde erro 400.
    if (typeof data !== 'string' || !dataDoCalendarioValida(data)) {
      throw new ErroValidacao('Informe a data no formato AAAA-MM-DD, por exemplo ?data=2026-12-25.');
    }

    // Pergunta para a API de feriados e devolve a resposta em JSON.
    const resultado = await consultarFeriado(data);
    res.json({ data, ...resultado });
  } catch (erro) {
    // Qualquer erro vai para o tratador de erros central (middlewares/tratadorErros.ts).
    next(erro);
  }
}
