/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/config/database.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Coautor: Henrique Monteiro (@HenriqueVMonteiro) - fuso horário das conexões.
 * Descrição: Pool de conexões com o Oracle. Todo acesso ao banco no projeto passa
 *            por aqui - nenhum repositório abre conexão por conta própria.
 *
 *            Usa o node-oracledb em "Thin mode" (JavaScript puro): não é preciso
 *            instalar o Oracle Instant Client em nenhuma máquina nem no CI.
 */

import oracledb from 'oracledb';
import { env } from './env.js';

/** Conexão de uma transação em andamento, repassada aos repositórios. */
export type Conexao = oracledb.Connection;

/*
 * Como os resultados chegam. Três ajustes que valem para TODAS as consultas:
 *
 * 1. OUT_FORMAT_OBJECT: cada linha vira um objeto, e não um array posicional.
 * 2. CLOB como string: sem isto, `descricao` e `texto` chegariam como streams,
 *    e cada repositório teria de consumi-los à mão.
 * 3. DATE e TIMESTAMP como string: o driver os converte usando o formato NLS da
 *    sessão, definido no sessionCallback abaixo. É o equivalente ao
 *    `dateStrings: true` que o projeto usava no MySQL, e evita que uma conversão
 *    para Date do JavaScript desloque o dia do prazo de finalização.
 */
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB];

const doisDigitos = (n: number): string => String(n).padStart(2, '0');

/** Data do Oracle -> 'AAAA-MM-DD', usando os componentes locais da sessão. */
function formatarData(valor: Date): string {
  return `${valor.getFullYear()}-${doisDigitos(valor.getMonth() + 1)}-${doisDigitos(valor.getDate())}`;
}

/** Timestamp do Oracle -> 'AAAA-MM-DD HH:MM:SS'. */
function formatarDataHora(valor: Date): string {
  return (
    `${formatarData(valor)} ${doisDigitos(valor.getHours())}:` +
    `${doisDigitos(valor.getMinutes())}:${doisDigitos(valor.getSeconds())}`
  );
}

/*
 * Converte DATE e TIMESTAMP em texto, no formato que docs/API.md publica.
 *
 * A conversão é feita por `converter`, e não por `{ type: STRING }`: o driver
 * ignora a troca de tipo para colunas de data e devolveria o Date do JavaScript
 * assim mesmo - conferido contra o banco, não suposto. Com um Date no lugar da
 * string, o prazo de finalização chegaria à tela como
 * "Thu Dec 10 2026 00:00:00 GMT-0300" em vez de "2026-12-10".
 *
 * A formatação usa os componentes locais do Date, que o driver monta no fuso da
 * sessão (-03:00, fixado abaixo) - então o dia nunca "anda" por diferença de fuso.
 */
oracledb.fetchTypeHandler = (metadados) => {
  const tipo = metadados.dbType?.num;
  // A assinatura de `converter` no driver é genérica (<T>(arg: T | null) => any),
  // por isso o parâmetro chega como unknown e o Date é confirmado aqui dentro.
  const comoTexto = (formatar: (data: Date) => string) => ({
    converter: <T,>(valor: T | null): string | null =>
      valor instanceof Date ? formatar(valor) : null,
  });

  if (tipo === oracledb.DB_TYPE_DATE.num) return comoTexto(formatarData);
  if (tipo === oracledb.DB_TYPE_TIMESTAMP.num) return comoTexto(formatarDataHora);
  return undefined;
};

/*
 * Roda ao abrir cada conexão nova do pool.
 *
 * O fuso: o container do Oracle roda em UTC. Sem fixar -03:00, um comentário
 * feito às 10:00 em Campinas seria gravado e exibido como 13:00 - e a data e o
 * horário do comentário são exigência do escopo (2.2.6). O mesmo vale para
 * TRUNC(CURRENT_DATE) nas consultas do Dashboard, que depois das 21h já
 * contaria o dia seguinte. (SYSDATE não serve: ele ignora o fuso da sessão.)
 *
 * Os formatos NLS: valem para o caminho inverso, quando um texto vira data. Um
 * INSERT que recebe o prazo como '2026-12-10' depende de NLS_DATE_FORMAT para
 * interpretá-lo. (A leitura é tratada pelo fetchTypeHandler acima.)
 */
function aoAbrirConexao(
  conexao: oracledb.Connection,
  _tag: string,
  callback: (erro?: Error) => void,
): void {
  const comandos = [
    `ALTER SESSION SET TIME_ZONE = '${env.banco.fuso}'`,
    "ALTER SESSION SET NLS_DATE_FORMAT = 'YYYY-MM-DD'",
    "ALTER SESSION SET NLS_TIMESTAMP_FORMAT = 'YYYY-MM-DD HH24:MI:SS'",
  ];
  Promise.all(comandos.map((comando) => conexao.execute(comando)))
    .then(() => callback())
    .catch((erro: Error) => callback(erro));
}

/**
 * Guarda a PROMESSA de criação do pool, e não o pool pronto. Se várias
 * requisições chegarem juntas antes de o pool existir, todas esperam a mesma
 * criação - guardando só o pool pronto, cada uma criaria um pool próprio, e as
 * conexões dos que ficassem para trás nunca seriam fechadas.
 */
let poolEmCriacao: Promise<oracledb.Pool> | undefined;

/**
 * Pool de conexões, criado na primeira vez que for usado.
 *
 * A criação é assíncrona no node-oracledb, diferente do mysql2 - por isso ela
 * acontece aqui, sob demanda, e não no carregamento do módulo.
 */
export function obterPool(): Promise<oracledb.Pool> {
  if (!poolEmCriacao) {
    poolEmCriacao = oracledb
      .createPool({
        user: env.banco.usuario,
        password: env.banco.senha,
        connectString: env.banco.connectString,
        poolMin: 1,
        poolMax: 10,
        sessionCallback: aoAbrirConexao,
      })
      .catch((erro: unknown) => {
        // Se o banco estava fora do ar, a próxima chamada tenta de novo.
        poolEmCriacao = undefined;
        throw erro;
      });
  }
  return poolEmCriacao;
}

/** Fecha o pool. Usado ao encerrar o processo e no fim dos testes. */
export async function fecharPool(): Promise<void> {
  if (poolEmCriacao) {
    const pool = await poolEmCriacao;
    poolEmCriacao = undefined;
    await pool.close(10);
  }
}

/**
 * Converte as chaves devolvidas pelo Oracle para o camelCase usado no código.
 *
 * O Oracle devolve os nomes de coluna em MAIÚSCULAS: `criado_em` chega como
 * `CRIADO_EM`. Sem esta conversão, `linha.criadoEm` seria `undefined` e o campo
 * sumiria da resposta da API **sem erro nenhum** - o tipo de falha que só
 * aparece quando alguém olha a tela. Converter em um ponto único, aqui, é o que
 * impede isso de acontecer em cada repositório.
 */
function paraCamelCase<T>(linha: Record<string, unknown>): T {
  const convertida: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(linha)) {
    const nome = chave
      .toLowerCase()
      .replace(/_([a-z0-9])/g, (_, letra: string) => letra.toUpperCase());
    convertida[nome] = valor;
  }
  return convertida as T;
}

/**
 * Executa uma consulta e devolve as linhas já em camelCase.
 *
 * `binds` aceita array (para `:1`, `:2`...) ou objeto (para binds nomeados).
 * Valores SEMPRE vão como bind, nunca concatenados no SQL - é o que impede
 * injeção de SQL.
 */
export async function consultar<T>(
  sql: string,
  binds: oracledb.BindParameters = [],
  conexao?: Conexao,
): Promise<T[]> {
  const executor = conexao ?? (await (await obterPool()).getConnection());
  try {
    const resultado = await executor.execute<Record<string, unknown>>(sql, binds, {
      autoCommit: false,
    });
    return (resultado.rows ?? []).map((linha) => paraCamelCase<T>(linha));
  } finally {
    // Só devolve ao pool a conexão que esta função abriu; a de uma transação em
    // andamento continua com quem a abriu.
    if (!conexao) await executor.close();
  }
}

/** Primeira linha da consulta, ou null. */
export async function consultarUm<T>(
  sql: string,
  binds: oracledb.BindParameters = [],
  conexao?: Conexao,
): Promise<T | null> {
  const linhas = await consultar<T>(sql, binds, conexao);
  return linhas[0] ?? null;
}

/**
 * Executa um comando de escrita (INSERT, UPDATE, ALTER).
 *
 * Fora de uma transação, confirma sozinho. Dentro, o commit fica por conta de
 * emTransacao() - para que a demanda e o histórico sejam gravados juntos.
 */
export async function executar(
  sql: string,
  binds: oracledb.BindParameters = [],
  conexao?: Conexao,
): Promise<oracledb.Result<unknown>> {
  const executor = conexao ?? (await (await obterPool()).getConnection());
  try {
    return await executor.execute(sql, binds, { autoCommit: !conexao });
  } finally {
    if (!conexao) await executor.close();
  }
}

/**
 * Executa uma função dentro de uma transação, com commit automático em caso de
 * sucesso e rollback em caso de erro.
 *
 * Toda alteração de demanda usa esta função: a mudança na tabela `demandas` e o
 * registro em `historico_demanda` precisam ser gravados juntos ou não gravados
 * de forma alguma - caso contrário o histórico exigido pelo escopo (2.2.7)
 * poderia ficar incompleto.
 */
export async function emTransacao<T>(operacao: (conexao: Conexao) => Promise<T>): Promise<T> {
  const conexao = await (await obterPool()).getConnection();
  try {
    const resultado = await operacao(conexao);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    await conexao.close();
  }
}

/** Verifica se o banco está acessível. Usado pela rota de health check. */
export async function bancoEstaAcessivel(): Promise<boolean> {
  try {
    await consultar('SELECT 1 AS ok FROM dual');
    return true;
  } catch {
    return false;
  }
}
