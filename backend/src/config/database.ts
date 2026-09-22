/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/config/database.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Pool de conexões com o MySQL. Todo acesso ao banco no projeto passa
 *            por aqui - nenhum repositório abre conexão por conta própria.
 */

import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.banco.host,
  port: env.banco.porta,
  user: env.banco.usuario,
  password: env.banco.senha,
  database: env.banco.nome,
  waitForConnections: true,
  connectionLimit: 10,
  // Datas voltam como string 'YYYY-MM-DD' em vez de objeto Date, evitando
  // problemas de fuso horário no campo prazo_finalizacao.
  dateStrings: true,
});

/*
 * Fixa o fuso de cada conexão aberta pelo pool. O MySQL do Docker roda em UTC:
 * sem isto, um comentário feito às 11:16 em Campinas seria gravado como 14:16 - e
 * a data e o horário do comentário são exigência do escopo (2.2.6). Fixar o fuso
 * aqui, e não no servidor, faz o sistema se comportar igual em qualquer MySQL,
 * seja o do Docker, seja um instalado localmente.
 *
 * O comando entra na fila da conexão antes de qualquer consulta da aplicação,
 * então nenhuma leitura ou gravação acontece com o fuso errado.
 */
pool.pool.on('connection', (conexao) => {
  conexao.query('SET time_zone = ?', [env.banco.fuso]);
});

/**
 * Executa uma função dentro de uma transação, com commit automático em caso de
 * sucesso e rollback em caso de erro.
 *
 * Toda alteração de demanda usa esta função: a mudança na tabela `demandas` e o
 * registro em `historico_demanda` precisam ser gravados juntos ou não gravados
 * de forma alguma - caso contrário o histórico exigido pelo escopo (2.2.7)
 * poderia ficar incompleto.
 */
export async function emTransacao<T>(
  operacao: (conexao: mysql.PoolConnection) => Promise<T>,
): Promise<T> {
  const conexao = await pool.getConnection();
  try {
    await conexao.beginTransaction();
    const resultado = await operacao(conexao);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

/** Verifica se o banco está acessível. Usado pela rota de health check. */
export async function bancoEstaAcessivel(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
