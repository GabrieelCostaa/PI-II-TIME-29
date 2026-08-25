/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/app.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Monta a aplicação Express - middlewares globais, rotas da API e
 *            tratamento de erros. Fica separado de server.ts para que a
 *            aplicação possa ser montada sem abrir uma porta (útil em testes).
 */

import cors from 'cors';
import express from 'express';
import rotas from './routes/index.js';
import { rotaNaoEncontrada, tratadorErros } from './middlewares/tratadorErros.js';

export function criarApp(): express.Express {
  const app = express();

  // O frontend é servido como arquivos estáticos, de uma origem diferente da
  // API, por isso o CORS precisa estar habilitado.
  app.use(cors());
  app.use(express.json());

  app.use('/api', rotas);

  // A ordem importa: 404 primeiro, tratador de erros por último.
  app.use(rotaNaoEncontrada);
  app.use(tratadorErros);

  return app;
}
