/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/repositories/comentarioRepository.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Coautor: Gabriel Costa (@GabrieelCostaa) - migração do MySQL para o Oracle.
 * Descrição: Acesso à tabela `comentarios` (escopo 2.2.6). Todo comentário é
 *            gravado vinculado a uma demanda e a um usuário, e a data/hora vem
 *            do próprio banco (DEFAULT LOCALTIMESTAMP), nunca do cliente.
 *            Comentários não podem ser editados nem excluídos: por isso este
 *            repositório só tem leitura e inserção.
 */

import oracledb from 'oracledb';
import { consultar, consultarUm, emTransacao, executar } from '../config/database.js';
import type { Comentario } from '../domain/tipos.js';

const SELECT_COMENTARIO = `SELECT c.id, c.demanda_id, c.usuario_id, u.nome AS usuario_nome, c.texto, c.criado_em
     FROM comentarios c
     JOIN usuarios u ON u.id = c.usuario_id`;

/** GET /demandas/:id/comentarios - do mais antigo para o mais recente. */
export async function listarPorDemanda(demandaId: number): Promise<Comentario[]> {
  return consultar<Comentario>(
    `${SELECT_COMENTARIO} WHERE c.demanda_id = :1 ORDER BY c.criado_em ASC, c.id ASC`,
    [demandaId],
  );
}

/** POST /demandas/:id/comentarios - grava e devolve o comentário já com autor e data. */
export async function inserir(
  demandaId: number,
  usuarioId: number,
  texto: string,
): Promise<Comentario> {
  return emTransacao(async (conexao) => {
    // RETURNING ... INTO substitui o insertId do MySQL: o Oracle devolve o id
    // gerado pela coluna IDENTITY no mesmo comando da inserção.
    const resultado = await executar(
      `INSERT INTO comentarios (demanda_id, usuario_id, texto)
       VALUES (:demandaId, :usuarioId, :texto)
       RETURNING id INTO :id`,
      {
        demandaId,
        usuarioId,
        texto,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      conexao,
    );

    const id = (resultado.outBinds as { id: number[] }).id[0];
    const comentario = await consultarUm<Comentario>(
      `${SELECT_COMENTARIO} WHERE c.id = :1`,
      [id],
      conexao,
    );
    if (!comentario) throw new Error('Comentário criado não pôde ser lido de volta.');
    return comentario;
  });
}
