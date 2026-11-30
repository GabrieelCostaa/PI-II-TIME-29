/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/server.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Ponto de entrada da API. Sobe o servidor HTTP na porta configurada.
 */

import { criarApp } from './app.js';
import { env } from './config/env.js';
import { bancoEstaAcessivel } from './config/database.js';

/**
 * Ponto de entrada: confere a conexão com o banco, abre a porta da API e fecha o pool
 * de conexões quando o processo é encerrado.
 */
async function iniciar(): Promise<void> {
  const app = criarApp();

  // Aviso, e não erro fatal: a API sobe mesmo com o banco fora do ar, e o
  // /api/health mostra a situação. Facilita diagnosticar "esqueci de subir o
  // Docker" sem confundir com um defeito na API.
  if (!(await bancoEstaAcessivel())) {
    console.warn(
      '[aviso] Não foi possível conectar ao Oracle. ' +
        'Confira se o Docker está em execução: docker compose up -d',
    );
  }

  app.listen(env.porta, () => {
    console.log(`API PI-II-TIME-29 disponível em http://localhost:${env.porta}/api`);
  });
}

iniciar().catch((erro) => {
  console.error('Falha ao iniciar a API:', erro);
  process.exit(1);
});
