/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/demandaGestaoRepository.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Acesso ao banco para a GESTÃO de uma demanda já cadastrada
 *            (Reunião 5, item 3): detalhes, edição, status, responsável,
 *            prioridade, prazo e cancelamento (escopo 2.2.4, 2.2.5, 2.2.7 e
 *            2.2.8).
 *
 *            Regra central deste arquivo: TODA alteração de demanda é gravada
 *            na MESMA transação que o registro correspondente em
 *            `historico_demanda`. Ou entram os dois, ou nenhum - assim o
 *            histórico exigido pelo escopo (2.2.7) nunca fica incompleto.
 *
 *            Não existe nenhum DELETE aqui: a exclusão física é proibida
 *            (2.2.8). Cancelar é um UPDATE de status.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { emTransacao, pool } from '../config/database.js';
import type { CampoHistorico, StatusDemanda } from '../domain/enums.js';
import type { DemandaDetalhada } from '../domain/tipos.js';
import { paraDemandaDetalhada } from './demandaRepository.js';
import type { LinhaDemandaDetalhada } from './demandaRepository.js';

/**
 * Colunas da tabela `demandas` que podem ser alteradas depois do cadastro.
 * Nome de coluna não pode ser parâmetro "?" do SQL, então ele é interpolado na
 * consulta - por isso só valores desta lista fechada chegam lá (ver
 * `aplicarAlteracoes`), o que elimina qualquer caminho para injeção de SQL.
 */
export type ColunaAlteravel =
  | 'titulo'
  | 'descricao'
  | 'tipo'
  | 'prioridade'
  | 'status'
  | 'responsavel_id'
  | 'prazo_finalizacao';

const COLUNAS_ALTERAVEIS: readonly ColunaAlteravel[] = [
  'titulo',
  'descricao',
  'tipo',
  'prioridade',
  'status',
  'responsavel_id',
  'prazo_finalizacao',
];

/** Um novo valor para uma coluna da demanda. */
export interface Alteracao {
  coluna: ColunaAlteravel;
  valor: string | number | null;
}

/** Uma linha a ser gravada em `historico_demanda` (2.2.7). */
export interface NovoRegistroHistorico {
  campo: CampoHistorico;
  valorAnterior: string | null;
  valorNovo: string | null;
}

interface LinhaNome extends RowDataPacket {
  nome: string;
}

/** Consulta base: demanda + nome do projeto + nome do responsável. */
const SELECT_DEMANDA_DETALHADA = `SELECT d.*, p.nome AS projeto_nome, u.nome AS responsavel_nome
     FROM demandas d
     LEFT JOIN projetos p ON p.id = d.projeto_id
     LEFT JOIN usuarios u ON u.id = d.responsavel_id`;

/** GET /demandas/:id - devolve a demanda ou null quando o id não existe. */
export async function buscarPorId(id: number): Promise<DemandaDetalhada | null> {
  const [linhas] = await pool.execute<LinhaDemandaDetalhada[]>(
    `${SELECT_DEMANDA_DETALHADA} WHERE d.id = ?`,
    [id],
  );
  const linha = linhas[0];
  return linha ? paraDemandaDetalhada(linha) : null;
}

/**
 * Nome do usuário ATIVO com esse id, ou null se não existir. Serve para validar
 * o responsável informado e para gravar o nome dele no histórico.
 */
export async function buscarNomeDoUsuarioAtivo(usuarioId: number): Promise<string | null> {
  const [linhas] = await pool.execute<LinhaNome[]>(
    'SELECT nome FROM usuarios WHERE id = ? AND ativo = TRUE LIMIT 1',
    [usuarioId],
  );
  return linhas[0]?.nome ?? null;
}

interface ParametrosAlteracao {
  demandaId: number;
  usuarioId: number;
  alteracoes: Alteracao[];
  historico: NovoRegistroHistorico[];
  /**
   * Quando informado, a alteração só acontece se a demanda AINDA estiver nesse
   * status (UPDATE ... WHERE status = ?). Protege contra duas pessoas mudando o
   * status ao mesmo tempo: a segunda recebe `false` em vez de sobrescrever.
   */
  statusEsperado?: StatusDemanda;
}

/**
 * Aplica as alterações na demanda, atualiza a data da última atualização
 * (2.2.5) e grava o histórico - tudo na mesma transação.
 *
 * @returns true se gravou; false se a demanda não existe ou não está mais no
 *          `statusEsperado` (nada é gravado nesse caso).
 */
export async function aplicarAlteracoes(parametros: ParametrosAlteracao): Promise<boolean> {
  const { demandaId, usuarioId, alteracoes, historico, statusEsperado } = parametros;

  if (alteracoes.length === 0) {
    throw new Error('aplicarAlteracoes chamado sem nenhuma alteração.');
  }
  for (const { coluna } of alteracoes) {
    if (!COLUNAS_ALTERAVEIS.includes(coluna)) {
      throw new Error(`Coluna "${coluna}" não pode ser alterada.`);
    }
  }

  const atribuicoes = alteracoes.map(({ coluna }) => `${coluna} = ?`).join(', ');
  const valores: Array<string | number | null> = alteracoes.map(({ valor }) => valor);
  const filtroStatus = statusEsperado ? ' AND status = ?' : '';

  return emTransacao(async (conexao) => {
    const [resultado] = await conexao.execute<ResultSetHeader>(
      // atualizado_em é definido de propósito (além do ON UPDATE do schema):
      // "a data da última atualização deverá ser modificada automaticamente
      // sempre que alguma informação relevante for alterada" (2.2.5).
      `UPDATE demandas SET ${atribuicoes}, atualizado_em = CURRENT_TIMESTAMP
       WHERE id = ?${filtroStatus}`,
      statusEsperado ? [...valores, demandaId, statusEsperado] : [...valores, demandaId],
    );
    if (resultado.affectedRows === 0) return false;

    for (const registro of historico) {
      await conexao.execute(
        `INSERT INTO historico_demanda (demanda_id, usuario_id, campo, valor_anterior, valor_novo)
         VALUES (?, ?, ?, ?, ?)`,
        [demandaId, usuarioId, registro.campo, registro.valorAnterior, registro.valorNovo],
      );
    }
    return true;
  });
}