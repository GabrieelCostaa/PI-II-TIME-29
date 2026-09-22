/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/demandaRepository.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Acesso à tabela `demandas` - a entidade principal do sistema
 *            (escopo 2.2). Só esta camada escreve SQL de demandas.
 *
 *            Não existe função de exclusão, e não deve existir: o escopo (2.2.8)
 *            proíbe a exclusão física. Cancelar é atualizar o status.
 */

import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database.js';
import type { Prioridade, StatusDemanda, TipoDemanda } from '../domain/enums.js';
import type { DemandaDetalhada, NovaDemanda } from '../domain/tipos.js';

type Executor = Pool | PoolConnection;

interface LinhaDemanda extends RowDataPacket {
  id: number;
  projeto_id: number;
  titulo: string;
  descricao: string | null;
  tipo: TipoDemanda;
  prioridade: Prioridade;
  status: StatusDemanda;
  responsavel_id: number | null;
  criado_por_id: number;
  prazo_finalizacao: string | null;
  criado_em: string;
  atualizado_em: string;
  projeto_nome: string;
  responsavel_nome: string | null;
  criado_por_nome: string;
}

/**
 * A demanda com os nomes do projeto, do responsável e de quem a criou já
 * resolvidos - é o que as telas de listagem e de detalhes exibem (2.2.9).
 * LEFT JOIN no responsável porque ele pode estar em branco (2.2.5).
 */
const SELECT_DETALHADA = `
  SELECT d.id, d.projeto_id, d.titulo, d.descricao, d.tipo, d.prioridade, d.status,
         d.responsavel_id, d.criado_por_id, d.prazo_finalizacao, d.criado_em,
         d.atualizado_em,
         p.nome AS projeto_nome,
         r.nome AS responsavel_nome,
         c.nome AS criado_por_nome
    FROM demandas d
    JOIN projetos p      ON p.id = d.projeto_id
    LEFT JOIN usuarios r ON r.id = d.responsavel_id
    JOIN usuarios c      ON c.id = d.criado_por_id`;

function paraDemanda(l: LinhaDemanda): DemandaDetalhada {
  return {
    id: l.id,
    projetoId: l.projeto_id,
    titulo: l.titulo,
    descricao: l.descricao,
    tipo: l.tipo,
    prioridade: l.prioridade,
    status: l.status,
    responsavelId: l.responsavel_id,
    criadoPorId: l.criado_por_id,
    prazoFinalizacao: l.prazo_finalizacao,
    criadoEm: l.criado_em,
    atualizadoEm: l.atualizado_em,
    projetoNome: l.projeto_nome,
    responsavelNome: l.responsavel_nome,
    criadoPorNome: l.criado_por_nome,
  };
}

export async function buscarPorId(id: number, executor: Executor = pool): Promise<DemandaDetalhada | null> {
  const [linhas] = await executor.query<LinhaDemanda[]>(`${SELECT_DETALHADA} WHERE d.id = ?`, [id]);
  const linha = linhas[0];
  return linha ? paraDemanda(linha) : null;
}

/**
 * Lê a demanda e TRAVA a linha até o fim da transação.
 *
 * Sem a trava, duas pessoas mudando o status ao mesmo tempo poderiam ambas ler
 * "Em revisão", ambas passar pela validação da máquina de estados e gravar
 * transições incompatíveis - uma concluindo e a outra devolvendo para Em
 * andamento. Com `FOR UPDATE`, a segunda espera a primeira terminar e já lê o
 * status novo. `OF d` trava só a linha da demanda, e não as de projetos e
 * usuários que entram no JOIN.
 */
export async function travarParaAlteracao(
  conexao: PoolConnection,
  id: number,
): Promise<DemandaDetalhada | null> {
  const [linhas] = await conexao.query<LinhaDemanda[]>(
    `${SELECT_DETALHADA} WHERE d.id = ? FOR UPDATE OF d`,
    [id],
  );
  const linha = linhas[0];
  return linha ? paraDemanda(linha) : null;
}

/**
 * Grava uma demanda nova e devolve o id gerado. O status não é informado: a
 * coluna tem DEFAULT 'ABERTA', e é assim que o escopo exige (2.2.3).
 */
export async function inserir(
  conexao: PoolConnection,
  dados: NovaDemanda,
  criadoPorId: number,
): Promise<number> {
  const [resultado] = await conexao.query<ResultSetHeader>(
    `INSERT INTO demandas
       (projeto_id, titulo, descricao, tipo, prioridade, responsavel_id, criado_por_id, prazo_finalizacao)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dados.projetoId,
      dados.titulo,
      dados.descricao,
      dados.tipo,
      dados.prioridade,
      dados.responsavelId,
      criadoPorId,
      dados.prazoFinalizacao,
    ],
  );
  return resultado.insertId;
}

/** Campos da demanda que podem ser alterados depois da criação. */
export interface CamposAtualizaveis {
  titulo?: string;
  descricao?: string | null;
  tipo?: TipoDemanda;
  prioridade?: Prioridade;
  status?: StatusDemanda;
  responsavelId?: number | null;
  prazoFinalizacao?: string | null;
}

/**
 * Nome da coluna de cada campo. O SQL do UPDATE é montado só com nomes desta
 * lista fixa - nunca com texto vindo da requisição -, e os valores seguem como
 * parâmetros `?`. Assim a montagem dinâmica não abre brecha para SQL injection.
 */
const COLUNAS: Record<keyof CamposAtualizaveis, string> = {
  titulo: 'titulo',
  descricao: 'descricao',
  tipo: 'tipo',
  prioridade: 'prioridade',
  status: 'status',
  responsavelId: 'responsavel_id',
  prazoFinalizacao: 'prazo_finalizacao',
};

/**
 * Atualiza apenas os campos informados. A coluna atualizado_em muda sozinha
 * (ON UPDATE CURRENT_TIMESTAMP no schema), como pede o escopo (2.2.5).
 */
export async function atualizar(
  conexao: PoolConnection,
  id: number,
  campos: CamposAtualizaveis,
): Promise<void> {
  const chaves = (Object.keys(campos) as (keyof CamposAtualizaveis)[]).filter(
    (chave) => campos[chave] !== undefined,
  );
  if (chaves.length === 0) return;

  const atribuicoes = chaves.map((chave) => `${COLUNAS[chave]} = ?`).join(', ');
  const valores = chaves.map((chave) => campos[chave]);

  await conexao.query(`UPDATE demandas SET ${atribuicoes} WHERE id = ?`, [...valores, id]);
}
