/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/config/env.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Leitura e validação das variáveis de ambiente. Falha logo na
 *            inicialização se algo obrigatório estiver faltando - é melhor a API
 *            não subir do que subir e quebrar na primeira requisição.
 */

import 'dotenv/config';

function obrigatoria(chave: string): string {
  const valor = process.env[chave];
  if (!valor) {
    throw new Error(
      `Variável de ambiente ${chave} não definida. Copie backend/.env.example para backend/.env.`,
    );
  }
  return valor;
}

function opcional(chave: string, padrao: string): string {
  return process.env[chave] ?? padrao;
}

export const env = {
  porta: Number(opcional('PORT', '3000')),
  banco: {
    host: opcional('DB_HOST', 'localhost'),
    porta: Number(opcional('DB_PORT', '3307')),
    usuario: obrigatoria('DB_USER'),
    senha: obrigatoria('DB_PASSWORD'),
    nome: obrigatoria('DB_NAME'),
    // Fuso em que o MySQL registra CURRENT_TIMESTAMP. Padrão: Brasília (UTC-3,
    // sem horário de verão desde 2019).
    fuso: opcional('DB_TIMEZONE', '-03:00'),
  },
  jwt: {
    segredo: obrigatoria('JWT_SECRET'),
    expiraEm: opcional('JWT_EXPIRES_IN', '8h'),
  },
  feriadosApiUrl: opcional('FERIADOS_API_URL', 'https://brasilapi.com.br/api/feriados/v1'),
} as const;
