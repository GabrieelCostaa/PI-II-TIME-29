/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/apoio.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Infraestrutura dos testes de integração. Sobe a API de verdade,
 *            ligada a um MySQL de verdade, e oferece atalhos para as requisições.
 *
 *            Os testes NÃO usam o banco de desenvolvimento (pi2_time29): cada
 *            arquivo de teste recria do zero o banco pi2_time29_teste a partir de
 *            database/schema.sql e database/seed.sql. Assim os testes podem criar,
 *            alterar e cancelar demandas à vontade sem bagunçar os dados de quem
 *            está desenvolvendo - e sempre partem do mesmo estado conhecido.
 *
 *            Pré-requisito: o MySQL do docker-compose.yml em execução
 *            (docker compose up -d). As credenciais de root podem ser trocadas
 *            pelas variáveis TESTE_DB_*.
 */

import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import path from 'node:path';
import mysql from 'mysql2/promise';

const BANCO_DE_TESTE = 'pi2_time29_teste';

export const conexaoRoot = {
  host: process.env.TESTE_DB_HOST ?? '127.0.0.1',
  port: Number(process.env.TESTE_DB_PORTA ?? 3307),
  user: process.env.TESTE_DB_USUARIO ?? 'root',
  password: process.env.TESTE_DB_SENHA ?? 'root',
};

/** Segredo usado para assinar os tokens durante os testes. */
export const SEGREDO_JWT_TESTE = 'segredo-usado-apenas-nos-testes';

/** Senha de todos os usuários do seed. */
export const SENHA_SEED = 'senha123';

/**
 * Apaga e recria o banco de teste executando os mesmos scripts que o Docker usa,
 * apenas trocando o nome do banco. Se o schema ou o seed quebrarem, os testes
 * quebram junto - o que é exatamente o objetivo.
 */
export async function recriarBancoDeTeste(): Promise<void> {
  const raiz = path.resolve(__dirname, '..', '..');
  const [schema, seed] = await Promise.all([
    readFile(path.join(raiz, 'database', 'schema.sql'), 'utf8'),
    readFile(path.join(raiz, 'database', 'seed.sql'), 'utf8'),
  ]);

  const conexao = await mysql.createConnection({
    ...conexaoRoot,
    charset: 'utf8mb4',
    multipleStatements: true,   // os scripts têm várias instruções em sequência
  });
  try {
    await conexao.query(`DROP DATABASE IF EXISTS ${BANCO_DE_TESTE}`);
    await conexao.query(schema.replaceAll('pi2_time29', BANCO_DE_TESTE));
    await conexao.query(seed.replaceAll('pi2_time29', BANCO_DE_TESTE));
  } finally {
    await conexao.end();
  }
}

/** Executa SQL direto no banco de teste - para preparar cenários e conferir efeitos. */
export async function consultarBancoDeTeste<T = mysql.RowDataPacket[]>(
  sql: string,
  valores: unknown[] = [],
): Promise<T> {
  const conexao = await mysql.createConnection({
    ...conexaoRoot,
    database: BANCO_DE_TESTE,
    charset: 'utf8mb4',
    dateStrings: true,
  });
  try {
    const [resultado] = await conexao.query(sql, valores);
    return resultado as T;
  } finally {
    await conexao.end();
  }
}

/**
 * Feriados nacionais de 2026 no formato da BrasilAPI. Nos testes a API externa é
 * simulada: o resultado não pode depender da internet nem da disponibilidade de
 * um serviço de terceiros. A integração com a BrasilAPI real é conferida à mão.
 */
const FERIADOS_2026 = [
  { date: '2026-09-07', name: 'Independência do Brasil', type: 'national' },
  { date: '2026-10-12', name: 'Nossa Senhora Aparecida', type: 'national' },
  { date: '2026-11-02', name: 'Finados', type: 'national' },
  { date: '2026-11-15', name: 'Proclamação da República', type: 'national' },
  { date: '2026-11-20', name: 'Dia Nacional de Zumbi e da Consciência Negra', type: 'national' },
  { date: '2026-12-25', name: 'Natal', type: 'national' },
];

/** Ano em que a API simulada responde erro - para testar a API fora do ar. */
export const ANO_COM_API_FORA_DO_AR = 2030;

export interface ApiDeTeste {
  url: string;
  /** Quantas vezes cada ano foi consultado na API de feriados simulada. */
  consultasDeFeriados: Map<string, number>;
  encerrar: () => Promise<void>;
}

async function iniciarBrasilApiSimulada(consultas: Map<string, number>): Promise<Server> {
  const servidor = createServer((req, res) => {
    const ano = (req.url ?? '').split('/').pop() ?? '';
    consultas.set(ano, (consultas.get(ano) ?? 0) + 1);

    if (ano === String(ANO_COM_API_FORA_DO_AR)) {
      res.writeHead(503).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(ano === '2026' ? FERIADOS_2026 : []));
  });
  await new Promise<void>((resolver) => servidor.listen(0, '127.0.0.1', () => resolver()));
  return servidor;
}

/**
 * Sobe a API numa porta livre, apontando para o banco de teste.
 *
 * As variáveis de ambiente são definidas ANTES de importar a aplicação: o módulo
 * config/env.ts lê process.env no momento em que é carregado. Por isso a
 * importação é dinâmica, e não um `import` no topo do arquivo.
 */
export async function iniciarApi(variaveisExtras: Record<string, string> = {}): Promise<ApiDeTeste> {
  const consultasDeFeriados = new Map<string, number>();
  const brasilApi = await iniciarBrasilApiSimulada(consultasDeFeriados);
  const portaBrasilApi = (brasilApi.address() as AddressInfo).port;

  Object.assign(process.env, {
    DB_HOST: conexaoRoot.host,
    DB_PORT: String(conexaoRoot.port),
    DB_USER: conexaoRoot.user,
    DB_PASSWORD: conexaoRoot.password,
    DB_NAME: BANCO_DE_TESTE,
    JWT_SECRET: SEGREDO_JWT_TESTE,
    JWT_EXPIRES_IN: '1h',
    DB_TIMEZONE: '-03:00',
    FERIADOS_API_URL: `http://127.0.0.1:${portaBrasilApi}`,
    ...variaveisExtras,
  });

  const { criarApp } = await import('../src/app.js');
  const { pool } = await import('../src/config/database.js');

  const servidor: Server = await new Promise((resolver) => {
    const s = criarApp().listen(0, '127.0.0.1', () => resolver(s));
  });
  const { port } = servidor.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}/api`,
    consultasDeFeriados,
    encerrar: async () => {
      await new Promise<void>((resolver) => servidor.close(() => resolver()));
      await new Promise<void>((resolver) => brasilApi.close(() => resolver()));
      await pool.end();   // sem isto o processo de teste não termina
    },
  };
}

export interface Resposta<T = any> {
  status: number;
  corpo: T;
  cabecalhos: Headers;
}

/** Faz uma requisição JSON à API, com ou sem token. */
export async function requisitar<T = any>(
  api: ApiDeTeste,
  metodo: string,
  caminho: string,
  opcoes: { token?: string; corpo?: unknown } = {},
): Promise<Resposta<T>> {
  const cabecalhos: Record<string, string> = {};
  if (opcoes.token) cabecalhos.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';

  const resposta = await fetch(api.url + caminho, {
    method: metodo,
    headers: cabecalhos,
    body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
  });
  const texto = await resposta.text();
  return { status: resposta.status, corpo: texto ? JSON.parse(texto) : null, cabecalhos: resposta.headers };
}

/** E-mails dos usuários do seed, pelo nome de quem são. */
export const USUARIOS = {
  ana: 'admin@time29.com',     // Administradora
  bruno: 'lider@time29.com',   // Líder do projeto 1 - Portal do Aluno
  carla: 'carla@time29.com',   // Líder do projeto 2 - Aplicativo de Vendas
  diego: 'diego@time29.com',   // Membro do projeto 1
  elisa: 'elisa@time29.com',   // Membro do projeto 2
} as const;

/** Faz login e devolve o token. Falha o teste se o login não funcionar. */
export async function entrar(api: ApiDeTeste, email: string): Promise<string> {
  const { status, corpo } = await requisitar(api, 'POST', '/auth/login', {
    corpo: { email, senha: SENHA_SEED },
  });
  if (status !== 200) {
    throw new Error(`Login de ${email} falhou com HTTP ${status}: ${JSON.stringify(corpo)}`);
  }
  return corpo.token;
}

/** Token de cada usuário do seed, para os testes usarem pelo nome. */
export async function entrarComTodos(api: ApiDeTeste): Promise<Record<keyof typeof USUARIOS, string>> {
  const nomes = Object.keys(USUARIOS) as (keyof typeof USUARIOS)[];
  const tokens = await Promise.all(nomes.map((n) => entrar(api, USUARIOS[n])));
  return Object.fromEntries(nomes.map((n, i) => [n, tokens[i]])) as Record<keyof typeof USUARIOS, string>;
}
