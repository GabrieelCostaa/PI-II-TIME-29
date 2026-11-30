/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/config/env.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Leitura e validação das variáveis de ambiente. Falha logo na
 *            inicialização se algo obrigatório estiver faltando - é melhor a API
 *            não subir do que subir e quebrar na primeira requisição.
 */

import 'dotenv/config';

/**
 * Lê uma variável que a API não consegue funcionar sem (ex.: senha do banco). Se
 * faltar, interrompe a inicialização com uma mensagem dizendo o que fazer.
 */
function obrigatoria(chave: string): string {
  const valor = process.env[chave];
  if (!valor) {
    throw new Error(
      `Variável de ambiente ${chave} não definida. Copie backend/.env.example para backend/.env.`,
    );
  }
  return valor;
}

/**
 * Lê uma variável que tem valor padrão razoável; usa o padrão quando ela não foi
 * definida no .env.
 */
function opcional(chave: string, padrao: string): string {
  return process.env[chave] ?? padrao;
}

export const env = {
  porta: Number(opcional('PORT', '3000')),
  banco: {
    usuario: obrigatoria('DB_USER'),
    senha: obrigatoria('DB_PASSWORD'),
    // Host, porta e serviço do Oracle numa string só, no formato que o driver
    // espera: "localhost:1521/FREEPDB1". FREEPDB1 é o PDB do docker-compose.yml.
    connectString: opcional('DB_CONNECT_STRING', 'localhost:1521/FREEPDB1'),
    // Fuso aplicado a cada conexão (ver config/database.ts). Padrão: Brasília.
    fuso: opcional('DB_TIMEZONE', '-03:00'),
  },
  jwt: {
    segredo: obrigatoria('JWT_SECRET'),
    expiraEm: opcional('JWT_EXPIRES_IN', '8h'),
  },
  feriadosApiUrl: opcional('FERIADOS_API_URL', 'https://brasilapi.com.br/api/feriados/v1'),
} as const;
