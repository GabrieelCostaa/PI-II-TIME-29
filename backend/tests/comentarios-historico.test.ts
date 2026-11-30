/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/comentarios-historico.test.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Testes de integração dos comentários e do histórico de alterações
 *            (card #13 - escopo 2.2.6 e 2.2.7).
 *
 *            Cenário do seed: a demanda 1 (projeto 1) tem dois comentários e três
 *            registros de histórico; a demanda 5 está cancelada; a demanda 7 é do
 *            projeto 2, que Diego não enxerga.
 */

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  type ApiDeTeste,
  consultarBancoDeTeste,
  entrarComTodos,
  iniciarApi,
  recriarBancoDeTeste,
  requisitar,
} from './apoio.js';

let api: ApiDeTeste;
let token: Awaited<ReturnType<typeof entrarComTodos>>;

before(async () => {
  await recriarBancoDeTeste();
  api = await iniciarApi();
  token = await entrarComTodos(api);
});

after(async () => {
  await api?.encerrar();
});

/** Um registro de histórico numa linha só, para comparar listas inteiras de uma vez. */
function resumir(r: { usuarioNome: string; campo: string; valorAnterior: string | null; valorNovo: string | null }) {
  return `${r.usuarioNome}: ${r.campo} ${r.valorAnterior} -> ${r.valorNovo}`;
}

/** Uma demanda nova no projeto 1, atribuída ao Diego, criada pelo Bruno. */
async function novaDemanda() {
  const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
    token: token.bruno,
    corpo: { projetoId: 1, titulo: 'Demanda de teste', descricao: 'Descrição de teste.', tipo: 'DEFEITO', prioridade: 'MEDIA', responsavelId: 4 },
  });
  assert.equal(status, 201);
  return corpo;
}

describe('Comentários - escopo 2.2.6', () => {
  it('lista os comentários da demanda na ordem da conversa, com autor, data e hora', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/demandas/1/comentarios', { token: token.diego });
    assert.equal(status, 200);
    assert.equal(corpo.length, 2);
    assert.deepEqual(corpo.map((c: { usuarioNome: string }) => c.usuarioNome), ['Diego Membro', 'Bruno Líder']);
    for (const c of corpo) assert.match(c.criadoEm, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('registra o comentário vinculado à demanda e ao autor, com data e hora automáticas', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/demandas/1/comentarios', {
      token: token.diego,
      corpo: { texto: '  Correção enviada para revisão.  ' },
    });
    assert.equal(status, 201);
    assert.equal(corpo.texto, 'Correção enviada para revisão.');
    assert.equal(corpo.usuarioNome, 'Diego Membro');
    assert.equal(corpo.demandaId, 1);

    const [linha] = await consultarBancoDeTeste<{ demanda_id: number; usuario_id: number; diferenca: number }[]>(
      // Diferença, em minutos, entre a hora gravada e o "agora" no fuso de Brasília.
      `SELECT demanda_id, usuario_id,
              ROUND((CAST(LOCALTIMESTAMP AS DATE) - CAST(criado_em AS DATE)) * 1440) AS diferenca
         FROM comentarios WHERE id = :1`,
      [corpo.id],
    );
    assert.equal(linha?.demanda_id, 1);
    assert.equal(linha?.usuario_id, 4);
    assert.ok(Math.abs(Number(linha?.diferenca)) <= 1, 'horário gravado no fuso de Brasília');

    const lista = await requisitar(api, 'GET', '/demandas/1/comentarios', { token: token.ana });
    assert.equal(lista.corpo.at(-1).id, corpo.id, 'o comentário novo aparece por último');
  });

  it('todos os perfis comentam, inclusive o Membro em demanda que não é dele', async () => {
    // A demanda 6 é do projeto 1 e não tem responsável.
    for (const t of [token.ana, token.bruno, token.diego]) {
      const { status } = await requisitar(api, 'POST', '/demandas/6/comentarios', { token: t, corpo: { texto: 'Visto.' } });
      assert.equal(status, 201);
    }
  });

  it('aceita comentário em demanda cancelada - registrar o motivo é um uso previsto', async () => {
    const { status } = await requisitar(api, 'POST', '/demandas/5/comentarios', {
      token: token.bruno, corpo: { texto: 'Cancelada porque o mural novo substituiu a tela.' },
    });
    assert.equal(status, 201);
  });

  it('não deixa comentar nem ler comentários de demanda de outra equipe', async () => {
    const ler = await requisitar(api, 'GET', '/demandas/7/comentarios', { token: token.diego });
    const escrever = await requisitar(api, 'POST', '/demandas/7/comentarios', { token: token.diego, corpo: { texto: 'Oi' } });
    // docs/API.md: 403 para demanda de projeto ao qual o usuário não está vinculado.
    assert.equal(ler.status, 403);
    assert.equal(escrever.status, 403);
  });

  it('recusa comentário vazio ou longo demais', async () => {
    const vazio = await requisitar(api, 'POST', '/demandas/1/comentarios', { token: token.ana, corpo: { texto: '   ' } });
    const longo = await requisitar(api, 'POST', '/demandas/1/comentarios', { token: token.ana, corpo: { texto: 'x'.repeat(2001) } });
    assert.equal(vazio.status, 400);
    assert.equal(longo.status, 400);
  });

  it('exige login', async () => {
    const { status } = await requisitar(api, 'GET', '/demandas/1/comentarios');
    assert.equal(status, 401);
  });

  it('comentários não podem ser editados nem excluídos', async () => {
    for (const metodo of ['PUT', 'DELETE']) {
      const { status } = await requisitar(api, metodo, '/demandas/1/comentarios', { token: token.ana, corpo: {} });
      assert.equal(status, 404, metodo);
    }
  });
});

describe('Histórico de alterações - escopo 2.2.7', () => {
  it('lista do mais recente ao mais antigo, com a frase pronta de cada registro', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/demandas/1/historico', { token: token.diego });
    assert.equal(status, 200);
    assert.deepEqual(corpo.map(resumir), [
      'Bruno Líder: RESPONSAVEL null -> Diego Membro',
      'Bruno Líder: PRIORIDADE ALTA -> CRITICA',
      'Bruno Líder: CRIACAO null -> ABERTA',
    ]);
    // Formato publicado em docs/API.md - a frase é montada pelo frontend.
    assert.deepEqual(
      Object.keys(corpo[0]).sort(),
      ['campo', 'criadoEm', 'demandaId', 'id', 'usuarioId', 'usuarioNome', 'valorAnterior', 'valorNovo'],
    );
  });

  it('registra automaticamente cada alteração feita pela API', async () => {
    const demanda = await novaDemanda();
    await requisitar(api, 'PATCH', `/demandas/${demanda.id}/status`, { token: token.diego, corpo: { status: 'EM_ANDAMENTO' } });
    await requisitar(api, 'PATCH', `/demandas/${demanda.id}/prioridade`, { token: token.bruno, corpo: { prioridade: 'CRITICA' } });

    const { corpo } = await requisitar(api, 'GET', `/demandas/${demanda.id}/historico`, { token: token.bruno });
    assert.deepEqual(corpo.map(resumir), [
      'Bruno Líder: PRIORIDADE MEDIA -> CRITICA',
      'Diego Membro: STATUS ABERTA -> EM_ANDAMENTO',
      'Bruno Líder: CRIACAO null -> Demanda de teste',
    ]);
  });

  it('o histórico continua inteiro depois do cancelamento', async () => {
    const demanda = await novaDemanda();
    await requisitar(api, 'PATCH', `/demandas/${demanda.id}/status`, { token: token.diego, corpo: { status: 'EM_ANDAMENTO' } });
    await requisitar(api, 'POST', `/demandas/${demanda.id}/cancelar`, { token: token.bruno });

    const { status, corpo } = await requisitar(api, 'GET', `/demandas/${demanda.id}/historico`, { token: token.bruno });
    assert.equal(status, 200);
    assert.equal(corpo.length, 3);
    assert.equal(resumir(corpo[0]), 'Bruno Líder: CANCELAMENTO EM_ANDAMENTO -> CANCELADA');
  });

  it('não existe rota para gravar, editar ou apagar o histórico', async () => {
    for (const metodo of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const { status } = await requisitar(api, metodo, '/demandas/1/historico', { token: token.ana, corpo: {} });
      assert.equal(status, 404, metodo);
    }
    const { corpo } = await requisitar(api, 'GET', '/demandas/1/historico', { token: token.ana });
    assert.equal(corpo.length, 3, 'nenhuma tentativa pode ter mudado o histórico');
  });

  it('todos os perfis veem o histórico, mas só das demandas que enxergam', async () => {
    for (const t of [token.ana, token.bruno, token.diego]) {
      assert.equal((await requisitar(api, 'GET', '/demandas/1/historico', { token: t })).status, 200);
    }
    assert.equal((await requisitar(api, 'GET', '/demandas/7/historico', { token: token.diego })).status, 403);
  });
});
