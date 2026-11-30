/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/apoio.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Infraestrutura dos testes de integração. Sobe a API de verdade,
 *            ligada a um Oracle de verdade, e oferece atalhos para as requisições.
 *
 *            Os testes NÃO usam o esquema de desenvolvimento (usuário pi2): cada
 *            arquivo de teste recria do zero o esquema do usuário pi2_teste a
 *            partir de database/schema.sql e database/seed.sql - os MESMOS scripts
 *            do Docker. Assim os testes podem criar, alterar e cancelar demandas à
 *            vontade sem bagunçar os dados de quem está desenvolvendo, sempre
 *            partem do mesmo estado conhecido, e um erro no schema ou no seed
 *            quebra os testes junto.
 *
 *            Pré-requisito: o Oracle do docker-compose.yml em execução
 *            (docker compose up -d). Os scripts são aplicados com o sqlplus que
 *            já existe DENTRO do container - nenhuma máquina precisa instalar o
 *            Oracle Instant Client. É o mesmo caminho que o CI usa.
 */

import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import oracledb from 'oracledb';

/** Usuário (esquema) do Oracle exclusivo dos testes. */
const USUARIO_TESTE = process.env.TESTE_DB_USUARIO ?? 'pi2_teste';
const SENHA_TESTE = process.env.TESTE_DB_SENHA ?? 'pi2_teste';
const CONNECT_STRING_TESTE = process.env.TESTE_DB_CONNECT_STRING ?? 'localhost:1521/FREEPDB1';

/** Serviço do PDB, para o sqlplus que roda dentro do container. */
const SERVICO_ORACLE = CONNECT_STRING_TESTE.split('/').pop() ?? 'FREEPDB1';

/** Conta com permissão de criar usuários (ORACLE_PASSWORD do docker-compose.yml). */
const ADMIN_ORACLE = process.env.TESTE_DB_ADMIN ?? 'system/oracle';

/** Nome do container no docker-compose.yml; no CI ele é achado pela imagem. */
const NOME_CONTAINER = process.env.TESTE_ORACLE_CONTAINER ?? 'pi2_time29_oracle';
const IMAGEM_ORACLE = 'gvenzl/oracle-free:23-slim';

/** Segredo usado para assinar os tokens durante os testes. */
export const SEGREDO_JWT_TESTE = 'segredo-usado-apenas-nos-testes';

/** Senha de todos os usuários do seed. */
export const SENHA_SEED = 'senha123';

/**
 * Executa um programa e devolve o que ele escreveu na saída. Se ele terminar com
 * erro, lança uma exceção com a saída inteira - é o que mostra, por exemplo, o
 * ORA-xxxxx de um script que quebrou.
 */
function rodar(programa: string, argumentos: string[], entrada?: string): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const processo = spawn(programa, argumentos, { stdio: ['pipe', 'pipe', 'pipe'] });
    let saida = '';
    processo.stdout.on('data', (parte) => (saida += parte));
    processo.stderr.on('data', (parte) => (saida += parte));
    processo.on('error', rejeitar);
    processo.on('close', (codigo) => {
      if (codigo === 0) resolver(saida);
      else rejeitar(new Error(`${programa} ${argumentos.join(' ')} terminou com código ${codigo}:\n${saida}`));
    });
    processo.stdin.end(entrada ?? '');
  });
}

let containerEmCache: string | undefined;

/** Acha o container do Oracle: pelo nome do docker-compose ou, no CI, pela imagem. */
async function descobrirContainer(): Promise<string> {
  if (containerEmCache) return containerEmCache;
  for (const filtro of [`name=${NOME_CONTAINER}`, `ancestor=${IMAGEM_ORACLE}`]) {
    const saida = await rodar('docker', ['ps', '--filter', filtro, '--format', '{{.ID}}']).catch(() => '');
    const id = saida.trim().split('\n')[0];
    if (id) {
      containerEmCache = id;
      return id;
    }
  }
  throw new Error('Container do Oracle não encontrado. Suba o banco antes dos testes: docker compose up -d');
}

/**
 * Roda comandos no sqlplus de dentro do container. WHENEVER SQLERROR faz o
 * sqlplus terminar com erro no primeiro comando que falhar, em vez de seguir em
 * frente e deixar o banco pela metade.
 */
async function sqlplus(credencial: string, comandos: string): Promise<string> {
  const container = await descobrirContainer();
  const script = ['WHENEVER SQLERROR EXIT FAILURE', 'WHENEVER OSERROR EXIT FAILURE', comandos, 'EXIT SUCCESS', ''].join('\n');
  return rodar(
    'docker',
    ['exec', '-i', container, 'sqlplus', '-s', '-L', `${credencial}@//localhost:1521/${SERVICO_ORACLE}`],
    script,
  );
}

/**
 * Cria o usuário de teste na primeira vez. O nome e a senha entram num comando
 * DDL, que não aceita bind; por isso só são aceitos letras, números e "_".
 */
async function garantirUsuarioDeTeste(): Promise<void> {
  const nomeSeguro = /^[A-Za-z][A-Za-z0-9_]*$/;
  if (!nomeSeguro.test(USUARIO_TESTE) || !nomeSeguro.test(SENHA_TESTE)) {
    throw new Error('TESTE_DB_USUARIO e TESTE_DB_SENHA aceitam apenas letras, números e "_".');
  }
  await sqlplus(
    ADMIN_ORACLE,
    `DECLARE
  ja_existe NUMBER;
BEGIN
  SELECT COUNT(*) INTO ja_existe FROM all_users WHERE username = UPPER('${USUARIO_TESTE}');
  IF ja_existe = 0 THEN
    EXECUTE IMMEDIATE 'CREATE USER ${USUARIO_TESTE} IDENTIFIED BY ${SENHA_TESTE}';
    EXECUTE IMMEDIATE 'GRANT CREATE SESSION, CREATE TABLE, CREATE TRIGGER, CREATE SEQUENCE TO ${USUARIO_TESTE}';
    EXECUTE IMMEDIATE 'GRANT UNLIMITED TABLESPACE TO ${USUARIO_TESTE}';
  END IF;
END;
/`,
  );
}

/**
 * Recria o esquema de teste executando os mesmos scripts que o Docker usa. O
 * schema.sql é idempotente (apaga as tabelas antes de criá-las), então rodar
 * de novo sempre volta ao estado do seed.
 */
export async function recriarBancoDeTeste(): Promise<void> {
  const container = await descobrirContainer();
  await garantirUsuarioDeTeste();

  const raiz = path.resolve(__dirname, '..', '..');
  for (const arquivo of ['schema.sql', 'seed.sql']) {
    await rodar('docker', ['cp', path.join(raiz, 'database', arquivo), `${container}:/tmp/teste-${arquivo}`]);
  }
  await sqlplus(`${USUARIO_TESTE}/${SENHA_TESTE}`, '@/tmp/teste-schema.sql\n@/tmp/teste-seed.sql');
}

/** Ajustes de sessão iguais aos da API (config/database.ts): fuso e formato de data. */
const AJUSTES_DE_SESSAO = [
  "ALTER SESSION SET TIME_ZONE = '-03:00'",
  "ALTER SESSION SET NLS_DATE_FORMAT = 'YYYY-MM-DD'",
  "ALTER SESSION SET NLS_TIMESTAMP_FORMAT = 'YYYY-MM-DD HH24:MI:SS'",
];

/**
 * Executa SQL direto no esquema de teste - para preparar cenários e conferir
 * efeitos que a API não mostra. Valores vão como bind (:1, :2...).
 *
 * O Oracle devolve os nomes de coluna em MAIÚSCULAS; aqui eles voltam em
 * minúsculas, iguais ao que está escrito no SQL do teste (valor_anterior,
 * usuario_id...).
 */
export async function consultarBancoDeTeste<T = Record<string, unknown>[]>(
  sql: string,
  valores: unknown[] = [],
): Promise<T> {
  const conexao = await oracledb.getConnection({
    user: USUARIO_TESTE,
    password: SENHA_TESTE,
    connectString: CONNECT_STRING_TESTE,
  });
  try {
    for (const ajuste of AJUSTES_DE_SESSAO) await conexao.execute(ajuste);
    const resultado = await conexao.execute<Record<string, unknown>>(sql, valores as oracledb.BindParameters, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      autoCommit: true,
    });
    const linhas = (resultado.rows ?? []).map((linha) =>
      Object.fromEntries(Object.entries(linha).map(([chave, valor]) => [chave.toLowerCase(), valor])),
    );
    return linhas as T;
  } finally {
    await conexao.close();
  }
}

// ---------------------------------------------------------------------------
// Datas e feriados
// ---------------------------------------------------------------------------

/**
 * Feriados nacionais de data fixa, no formato da BrasilAPI. Nos testes a API
 * externa é simulada: o resultado não pode depender da internet nem da
 * disponibilidade de um serviço de terceiros. A BrasilAPI real é conferida à mão.
 */
const FERIADOS_FIXOS: readonly (readonly [string, string])[] = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Dia Nacional de Zumbi e da Consciência Negra'],
  ['12-25', 'Natal'],
];

/** Ano em que a API simulada responde erro - para testar a API fora do ar. */
export const ANO_COM_API_FORA_DO_AR = 2099;

/** Feriados simulados de um ano, como a BrasilAPI os devolveria. */
function feriadosDoAno(ano: number) {
  return FERIADOS_FIXOS.map(([mesDia, nome]) => ({ date: `${ano}-${mesDia}`, name: nome, type: 'national' }));
}

/**
 * Data de hoje + N dias, no formato AAAA-MM-DD e no fuso do processo - o mesmo
 * que prazoService usa para recusar datas passadas.
 *
 * As datas dos testes são sempre relativas a hoje: datas fixas (ex.:
 * "2026-10-20") viram "data no passado" com o tempo e quebrariam os testes
 * sem que nada no sistema tivesse mudado.
 */
export function dataEmDias(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  return data.toLocaleDateString('sv-SE');
}

/** Se a data é um dos feriados simulados. */
function ehFeriadoSimulado(data: string): boolean {
  return FERIADOS_FIXOS.some(([mesDia]) => data.endsWith(`-${mesDia}`));
}

/** As próximas `quantas` datas futuras que não são feriado, a partir de hoje + `aPartirDe` dias. */
export function datasSemFeriado(aPartirDe: number, quantas: number): string[] {
  const datas: string[] = [];
  for (let dias = aPartirDe; datas.length < quantas; dias++) {
    const data = dataEmDias(dias);
    if (!ehFeriadoSimulado(data)) datas.push(data);
  }
  return datas;
}

/** Uma data futura que não é feriado. */
export function diaSemFeriado(aPartirDe: number): string {
  return datasSemFeriado(aPartirDe, 1)[0]!;
}

/** O próximo feriado simulado a partir de amanhã, com o nome que a API devolveria. */
export function proximoFeriado(): { data: string; nome: string } {
  for (let dias = 1; dias <= 366; dias++) {
    const data = dataEmDias(dias);
    const feriado = FERIADOS_FIXOS.find(([mesDia]) => data.endsWith(`-${mesDia}`));
    if (feriado) return { data, nome: feriado[1] };
  }
  throw new Error('Nenhum feriado simulado nos próximos 12 meses.');
}

// ---------------------------------------------------------------------------
// API de teste
// ---------------------------------------------------------------------------

export interface ApiDeTeste {
  url: string;
  /** Quantas vezes cada ano foi consultado na API de feriados simulada. */
  consultasDeFeriados: Map<string, number>;
  encerrar: () => Promise<void>;
}

/** Sobe um servidor HTTP local que imita a BrasilAPI, contando as consultas por ano. */
async function iniciarBrasilApiSimulada(consultas: Map<string, number>): Promise<Server> {
  const servidor = createServer((req, res) => {
    const ano = (req.url ?? '').split('/').pop() ?? '';
    consultas.set(ano, (consultas.get(ano) ?? 0) + 1);

    if (ano === String(ANO_COM_API_FORA_DO_AR)) {
      res.writeHead(503).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(feriadosDoAno(Number(ano))));
  });
  await new Promise<void>((resolver) => servidor.listen(0, '127.0.0.1', () => resolver()));
  return servidor;
}

/**
 * Sobe a API numa porta livre, apontando para o esquema de teste.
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
    DB_USER: USUARIO_TESTE,
    DB_PASSWORD: SENHA_TESTE,
    DB_CONNECT_STRING: CONNECT_STRING_TESTE,
    DB_TIMEZONE: '-03:00',
    JWT_SECRET: SEGREDO_JWT_TESTE,
    JWT_EXPIRES_IN: '1h',
    FERIADOS_API_URL: `http://127.0.0.1:${portaBrasilApi}`,
    ...variaveisExtras,
  });

  const { criarApp } = await import('../src/app.js');
  const { fecharPool } = await import('../src/config/database.js');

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
      await fecharPool(); // sem isto o processo de teste não termina
    },
  };
}

/** Resposta de uma requisição feita pelos testes: código HTTP, corpo JSON e cabeçalhos. */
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
  ana: 'admin@time29.com', // Administradora
  bruno: 'lider@time29.com', // Líder do projeto 1 - Portal do Aluno
  carla: 'carla@time29.com', // Líder do projeto 2 - Aplicativo de Vendas
  diego: 'diego@time29.com', // Membro do projeto 1
  elisa: 'elisa@time29.com', // Membro do projeto 2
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
