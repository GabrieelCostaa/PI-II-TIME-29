/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/demandaGestaoRepository.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Coautor: Gabriel Costa (@GabrieelCostaa) - migração do MySQL para o Oracle.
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

import type oracledb from 'oracledb';
import { consultarUm, emTransacao, executar } from '../config/database.js';
import type { CampoHistorico, StatusDemanda } from '../domain/enums.js';
import type { DemandaDetalhada } from '../domain/tipos.js';
import { SELECT_DEMANDA_DETALHADA } from './demandaRepository.js';

/**
 * Colunas da tabela `demandas` que podem ser alteradas depois do cadastro.
 * Nome de coluna não pode ser bind do SQL, então ele é interpolado na consulta -
 * por isso só valores desta lista fechada chegam lá (ver `aplicarAlteracoes`),
 * o que elimina qualquer caminho para injeção de SQL.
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

/** GET /demandas/:id - devolve a demanda ou null quando o id não existe. */
export async function buscarPorId(id: number): Promise<DemandaDetalhada | null> {
  return consultarUm<DemandaDetalhada>(`${SELECT_DEMANDA_DETALHADA} WHERE d.id = :1`, [id]);
}

/**
 * O que uma alteração de demanda precisa: quais colunas mudam e quais registros de
 * histórico gravar junto, na mesma transação.
 */
interface ParametrosAlteracao {
  demandaId: number;
  usuarioId: number;
  alteracoes: Alteracao[];
  historico: NovoRegistroHistorico[];
  /**
   * Quando informado, a alteração só acontece se a demanda AINDA estiver nesse
   * status (UPDATE ... WHERE status = :status). Protege contra duas pessoas
   * mudando o status ao mesmo tempo: a segunda recebe `false` em vez de
   * sobrescrever.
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

  // Binds nomeados a partir do nome da coluna: `titulo = :v_titulo`. Mantém o
  // valor junto do seu destino, sem depender da ordem dos parâmetros.
  const valores: Record<string, unknown> = { demandaId };
  const atribuicoes = alteracoes
    .map(({ coluna, valor }) => {
      valores[`v_${coluna}`] = valor;
      return `${coluna} = :v_${coluna}`;
    })
    .join(', ');

  const filtroStatus = statusEsperado ? ' AND status = :statusEsperado' : '';
  if (statusEsperado) valores.statusEsperado = statusEsperado;

  return emTransacao(async (conexao) => {
    const resultado = await executar(
      // atualizado_em é definido de propósito (além do trigger do schema):
      // "a data da última atualização deverá ser modificada automaticamente
      // sempre que alguma informação relevante for alterada" (2.2.5).
      `UPDATE demandas SET ${atribuicoes}, atualizado_em = LOCALTIMESTAMP
       WHERE id = :demandaId${filtroStatus}`,
      valores as oracledb.BindParameters,
      conexao,
    );
    // rowsAffected é o equivalente do affectedRows do MySQL.
    if ((resultado.rowsAffected ?? 0) === 0) return false;

    for (const registro of historico) {
      await executar(
        `INSERT INTO historico_demanda (demanda_id, usuario_id, campo, valor_anterior, valor_novo)
         VALUES (:demandaId, :usuarioId, :campo, :valorAnterior, :valorNovo)`,
        {
          demandaId,
          usuarioId,
          campo: registro.campo,
          valorAnterior: registro.valorAnterior,
          valorNovo: registro.valorNovo,
        },
        conexao,
      );
    }
    return true;
  });
}
