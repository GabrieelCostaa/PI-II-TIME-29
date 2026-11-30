/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/demandas.test.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Testes de integração do gerenciamento de demandas com máquina de
 *            estados (card #12 - escopo 2.2.3, 2.2.4, 2.2.5 e 2.2.8).
 *
 *            Cada teste que altera dados cria a PRÓPRIA demanda, para não depender
 *            da ordem em que os testes rodam. Cenário do seed: Bruno (Líder) e
 *            Diego (Membro) no projeto 1; Carla (Líder) e Elisa (Membro) no
 *            projeto 2; Ana é Administradora.
 */

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  ANO_COM_API_FORA_DO_AR,
  type ApiDeTeste,
  consultarBancoDeTeste,
  datasSemFeriado,
  diaSemFeriado,
  entrarComTodos,
  proximoFeriado,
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

/** Uma demanda nova no projeto 1, atribuída ao Diego, criada pelo Bruno. */
async function novaDemanda(extra: Record<string, unknown> = {}) {
  const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
    token: token.bruno,
    corpo: { projetoId: 1, titulo: 'Demanda de teste', descricao: 'Descrição de teste.', tipo: 'TAREFA', prioridade: 'MEDIA', responsavelId: 4, ...extra },
  });
  assert.equal(status, 201, JSON.stringify(corpo));
  return corpo;
}

/** Registros de histórico da demanda, na ordem em que foram gravados. */
async function historicoDe(demandaId: number) {
  return consultarBancoDeTeste<{ campo: string; valor_anterior: string | null; valor_novo: string | null; usuario_id: number }[]>(
    'SELECT campo, valor_anterior, valor_novo, usuario_id FROM historico_demanda WHERE demanda_id = :1 ORDER BY id',
    [demandaId],
  );
}

async function mudarStatus(id: number, status: string, t = token.bruno) {
  return requisitar(api, 'PATCH', `/demandas/${id}/status`, { token: t, corpo: { status } });
}

describe('POST /demandas - cadastrar', () => {
  it('cria a demanda sempre como Aberta e registra a criação no histórico', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: {
        projetoId: 1,
        titulo: '  Validar CNPJ no cadastro  ',
        descricao: 'Impedir o envio quando o CNPJ for inválido.',
        tipo: 'TAREFA',
        prioridade: 'ALTA',
        responsavelId: 4,
        prazoFinalizacao: diaSemFeriado(30),
      },
    });
    assert.equal(status, 201);
    assert.equal(corpo.status, 'ABERTA');
    assert.equal(corpo.titulo, 'Validar CNPJ no cadastro');   // espaços das pontas removidos
    assert.equal(corpo.projetoNome, 'Portal do Aluno');
    assert.equal(corpo.responsavelNome, 'Diego Membro');
    assert.match(corpo.criadoEm, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);   // registrada automaticamente

    assert.deepEqual(await historicoDe(corpo.id), [
      // O registro de criação guarda o título com que a demanda nasceu.
      { campo: 'CRIACAO', valor_anterior: null, valor_novo: 'Validar CNPJ no cadastro', usuario_id: 2 },
    ]);
  });

  it('grava a data de criação no horário de Brasília, e não em UTC', async () => {
    const demanda = await novaDemanda();
    const [linha] = await consultarBancoDeTeste<{ diferenca: number }[]>(
      // Diferença, em minutos, entre a data gravada e o "agora" em UTC-3.
      'SELECT ROUND((CAST(LOCALTIMESTAMP AS DATE) - CAST(criado_em AS DATE)) * 1440) AS diferenca FROM demandas WHERE id = :1',
      [demanda.id],
    );
    assert.ok(Math.abs(Number(linha?.diferenca)) <= 1, `diferença de ${linha?.diferenca} minutos`);
  });

  it('aceita demanda sem responsável e sem prazo (2.2.5)', async () => {
    const demanda = await novaDemanda({ responsavelId: null });
    assert.equal(demanda.responsavelId, null);
    assert.equal(demanda.responsavelNome, null);
    assert.equal(demanda.prazoFinalizacao, null);
  });

  it('ignora o status enviado no corpo: toda demanda nasce Aberta (2.2.3 e Reunião 4)', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: { projetoId: 1, titulo: 'Tentando nascer concluída', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA', status: 'CONCLUIDA' },
    });
    assert.equal(status, 201);
    assert.equal(corpo.status, 'ABERTA');
  });

  it('recusa prazo em feriado nacional, citando o feriado (2.2.5)', async () => {
    const feriado = proximoFeriado();
    const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: { projetoId: 1, titulo: 'Entrega no feriado', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA', prazoFinalizacao: feriado.data },
    });
    assert.equal(status, 400);
    assert.ok(corpo.erro.includes(feriado.nome), corpo.erro);

    const [linha] = await consultarBancoDeTeste<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM demandas WHERE titulo = 'Entrega no feriado'",
    );
    assert.equal(Number(linha?.total), 0, 'a demanda não pode ter sido gravada');
  });

  it('recusa o prazo se a API de feriados estiver fora do ar, em vez de gravar sem verificar', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: { projetoId: 1, titulo: 'API fora do ar', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA', prazoFinalizacao: `${ANO_COM_API_FORA_DO_AR}-05-10` },
    });
    assert.equal(status, 400);
    assert.match(corpo.erro, /Não foi possível verificar/);
  });

  it('consulta a API de feriados uma única vez por ano (cache)', async () => {
    // Duas datas do MESMO ano (três candidatas cobrem uma eventual virada de ano).
    const [d1, d2, d3] = datasSemFeriado(40, 3) as [string, string, string];
    const [primeira, segunda] = d1.slice(0, 4) === d2.slice(0, 4) ? [d1, d2] : [d2, d3];
    const ano = primeira.slice(0, 4);

    const antes = api.consultasDeFeriados.get(ano) ?? 0;
    await novaDemanda({ prazoFinalizacao: primeira });
    await novaDemanda({ prazoFinalizacao: segunda });
    assert.ok(antes <= 1);
    assert.equal(api.consultasDeFeriados.get(ano), 1);
  });

  it('recusa data que não existe no calendário', async () => {
    const { status } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: { projetoId: 1, titulo: 'Dia 30 de fevereiro', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA', prazoFinalizacao: '2026-02-30' },
    });
    assert.equal(status, 400);
  });

  it('recusa responsável que não é integrante do projeto', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: { projetoId: 1, titulo: 'Elisa é do projeto 2', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA', responsavelId: 5 },
    });
    assert.equal(status, 400);
    assert.equal(corpo.erro, 'O responsável informado não está vinculado ao projeto da demanda.');
  });

  it('não deixa o Líder criar demanda em projeto de outra equipe (2.1.2)', async () => {
    const { status } = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno,
      corpo: { projetoId: 2, titulo: 'Projeto da Carla', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA' },
    });
    assert.equal(status, 403);
  });

  it('não deixa o Membro da Equipe criar demandas (2.1.3)', async () => {
    const { status } = await requisitar(api, 'POST', '/demandas', {
      token: token.diego,
      corpo: { projetoId: 1, titulo: 'Membro criando', descricao: 'Descrição de teste.', prioridade: 'MEDIA', tipo: 'TAREFA' },
    });
    assert.equal(status, 403);
  });

  it('valida os campos obrigatórios e os valores de tipo', async () => {
    const semTitulo = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno, corpo: { projetoId: 1, tipo: 'TAREFA' },
    });
    const tipoInvalido = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno, corpo: { projetoId: 1, titulo: 'X', tipo: 'EPICO' },
    });
    const projetoBooleano = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno, corpo: { projetoId: true, titulo: 'X', tipo: 'TAREFA' },
    });
    // Reunião 4: título, descrição, tipo, prioridade e projeto são obrigatórios.
    const semDescricao = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno, corpo: { projetoId: 1, titulo: 'Sem descrição', tipo: 'TAREFA', prioridade: 'ALTA' },
    });
    const semPrioridade = await requisitar(api, 'POST', '/demandas', {
      token: token.bruno, corpo: { projetoId: 1, titulo: 'Sem prioridade', descricao: 'X', tipo: 'TAREFA' },
    });
    assert.equal(semDescricao.status, 400);
    assert.equal(semPrioridade.status, 400);
    assert.equal(semTitulo.status, 400);
    assert.equal(tipoInvalido.status, 400);
    assert.equal(projetoBooleano.status, 400);
  });
});

describe('GET /demandas/:id - visualizar detalhes', () => {
  it('devolve todos os campos mínimos do escopo (2.2.5), com os nomes resolvidos', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/demandas/1', { token: token.diego });
    assert.equal(status, 200);
    assert.equal(corpo.titulo, 'Corrigir erro ao exportar histórico em PDF');
    assert.equal(corpo.tipo, 'DEFEITO');
    assert.equal(corpo.prioridade, 'CRITICA');
    assert.equal(corpo.status, 'ABERTA');
    assert.equal(corpo.projetoNome, 'Portal do Aluno');
    assert.equal(corpo.responsavelNome, 'Diego Membro');
    // O seed calcula o prazo a partir de hoje; o esperado vem do próprio banco.
    const [linha] = await consultarBancoDeTeste<{ prazo: string }[]>(
      "SELECT TO_CHAR(prazo_finalizacao, 'YYYY-MM-DD') AS prazo FROM demandas WHERE id = 1",
    );
    assert.equal(corpo.prazoFinalizacao, linha?.prazo);
    assert.ok(corpo.criadoEm && corpo.atualizadoEm);
  });

  it('responde 403 para demanda de outra equipe e 404 para inexistente (docs/API.md)', async () => {
    const outraEquipe = await requisitar(api, 'GET', '/demandas/7', { token: token.diego });
    const inexistente = await requisitar(api, 'GET', '/demandas/9999', { token: token.ana });
    assert.equal(outraEquipe.status, 403);
    assert.equal(inexistente.status, 404);
    assert.equal(inexistente.corpo.erro, 'Demanda não encontrada.');
  });

  it('o Administrador vê demandas de qualquer projeto', async () => {
    const { status } = await requisitar(api, 'GET', '/demandas/7', { token: token.ana });
    assert.equal(status, 200);
  });
});

describe('PUT /demandas/:id - editar', () => {
  it('altera só o que mudou e registra valor anterior e novo de cada campo', async () => {
    const [prazoAntigo, prazoNovo] = datasSemFeriado(50, 2) as [string, string];
    const demanda = await novaDemanda({ prazoFinalizacao: prazoAntigo });
    const { status, corpo } = await requisitar(api, 'PUT', `/demandas/${demanda.id}`, {
      token: token.bruno,
      corpo: { titulo: 'Título corrigido', tipo: 'TAREFA', prazoFinalizacao: prazoNovo },
    });
    assert.equal(status, 200);
    assert.equal(corpo.titulo, 'Título corrigido');

    // tipo não mudou (já era TAREFA), então não gera registro.
    assert.deepEqual((await historicoDe(demanda.id)).slice(1), [
      { campo: 'TITULO', valor_anterior: 'Demanda de teste', valor_novo: 'Título corrigido', usuario_id: 2 },
      { campo: 'PRAZO_FINALIZACAO', valor_anterior: prazoAntigo, valor_novo: prazoNovo, usuario_id: 2 },
    ]);
  });

  it('não grava nada quando nenhum valor muda', async () => {
    const demanda = await novaDemanda();
    const { status } = await requisitar(api, 'PUT', `/demandas/${demanda.id}`, {
      token: token.bruno, corpo: { titulo: demanda.titulo, tipo: demanda.tipo },
    });
    assert.equal(status, 200);
    assert.equal((await historicoDe(demanda.id)).length, 1);   // só a criação
  });

  it('não consulta a API de feriados quando o prazo não muda', async () => {
    // Prazo num ano em que a API simulada está fora do ar, gravado direto no banco.
    const demanda = await novaDemanda();
    await consultarBancoDeTeste("UPDATE demandas SET prazo_finalizacao = TO_DATE(:1, 'YYYY-MM-DD') WHERE id = :2", [`${ANO_COM_API_FORA_DO_AR}-05-10`, demanda.id]);

    const { status } = await requisitar(api, 'PUT', `/demandas/${demanda.id}`, {
      token: token.bruno,
      corpo: { titulo: 'Só o título', prazoFinalizacao: `${ANO_COM_API_FORA_DO_AR}-05-10` },
    });
    assert.equal(status, 200, 'corrigir o título não pode depender da API externa');
  });

  it('recusa prazo em feriado também na edição (2.2.5)', async () => {
    const demanda = await novaDemanda();
    const { status } = await requisitar(api, 'PUT', `/demandas/${demanda.id}`, {
      token: token.bruno, corpo: { prazoFinalizacao: proximoFeriado().data },
    });
    assert.equal(status, 400);
  });

  it('manda prioridade, responsável e status para as rotas próprias', async () => {
    const demanda = await novaDemanda();
    for (const corpo of [{ prioridade: 'ALTA' }, { responsavelId: null }, { status: 'EM_ANDAMENTO' }, { projetoId: 2 }]) {
      const { status } = await requisitar(api, 'PUT', `/demandas/${demanda.id}`, { token: token.bruno, corpo });
      assert.equal(status, 400, JSON.stringify(corpo));
    }
  });

  it('demanda concluída não muda mais de status (2.2.4)', async () => {
    // A demanda 4 do seed está Concluída.
    const { status } = await mudarStatus(4, 'EM_ANDAMENTO');
    assert.equal(status, 409);
  });

  it('não deixa o Membro editar (2.1.3)', async () => {
    const { status } = await requisitar(api, 'PUT', '/demandas/1', { token: token.diego, corpo: { titulo: 'X' } });
    assert.equal(status, 403);
  });
});

describe('PATCH /demandas/:id/status - máquina de estados (2.2.4)', () => {
  it('percorre o fluxo completo e registra cada transição no histórico', async () => {
    const demanda = await novaDemanda();
    assert.equal((await mudarStatus(demanda.id, 'EM_ANDAMENTO', token.diego)).status, 200);
    assert.equal((await mudarStatus(demanda.id, 'EM_REVISAO', token.diego)).status, 200);
    const concluida = await mudarStatus(demanda.id, 'CONCLUIDA', token.bruno);
    assert.equal(concluida.status, 200);
    assert.equal(concluida.corpo.status, 'CONCLUIDA');

    assert.deepEqual((await historicoDe(demanda.id)).slice(1), [
      { campo: 'STATUS', valor_anterior: 'ABERTA', valor_novo: 'EM_ANDAMENTO', usuario_id: 4 },
      { campo: 'STATUS', valor_anterior: 'EM_ANDAMENTO', valor_novo: 'EM_REVISAO', usuario_id: 4 },
      { campo: 'STATUS', valor_anterior: 'EM_REVISAO', valor_novo: 'CONCLUIDA', usuario_id: 2 },
    ]);
  });

  it('não conclui direto de Em andamento (409)', async () => {
    const demanda = await novaDemanda();
    await mudarStatus(demanda.id, 'EM_ANDAMENTO');
    const { status, corpo } = await mudarStatus(demanda.id, 'CONCLUIDA');
    assert.equal(status, 409);
    assert.equal(corpo.erro, 'A demanda precisa passar por Em revisão antes de ser concluída.');
  });

  it('não volta de Em andamento para Aberta (409)', async () => {
    const demanda = await novaDemanda();
    await mudarStatus(demanda.id, 'EM_ANDAMENTO');
    const { status } = await mudarStatus(demanda.id, 'ABERTA');
    assert.equal(status, 409);
  });

  it('devolve de Em revisão para Em andamento', async () => {
    const demanda = await novaDemanda();
    await mudarStatus(demanda.id, 'EM_ANDAMENTO');
    await mudarStatus(demanda.id, 'EM_REVISAO');
    const { status, corpo } = await mudarStatus(demanda.id, 'EM_ANDAMENTO');
    assert.equal(status, 200);
    assert.equal(corpo.status, 'EM_ANDAMENTO');
  });

  it('recusa mudar para o status em que a demanda já está', async () => {
    const demanda = await novaDemanda();
    const { status, corpo } = await mudarStatus(demanda.id, 'ABERTA');
    assert.equal(status, 409);
    assert.equal(corpo.erro, 'A demanda já está com o status Aberta.');
  });

  it('o Membro não conclui: é transição do Líder ou do Administrador (403)', async () => {
    const demanda = await novaDemanda();
    await mudarStatus(demanda.id, 'EM_ANDAMENTO', token.diego);
    await mudarStatus(demanda.id, 'EM_REVISAO', token.diego);
    const { status, corpo } = await mudarStatus(demanda.id, 'CONCLUIDA', token.diego);
    assert.equal(status, 403);
    assert.equal(corpo.erro, 'Seu perfil não permite esta mudança de status.');
  });

  it('o Membro só move demandas atribuídas a ele (2.1.3)', async () => {
    const semResponsavel = await novaDemanda({ responsavelId: null });
    const { status, corpo } = await mudarStatus(semResponsavel.id, 'EM_ANDAMENTO', token.diego);
    assert.equal(status, 403);
    assert.equal(corpo.erro, 'Você só pode alterar o status de demandas atribuídas a você.');
  });

  it('valor de status inexistente é recusado com 400', async () => {
    const { status } = await mudarStatus(1, 'PAUSADA');
    assert.equal(status, 400);
  });
});

describe('PATCH /demandas/:id/responsavel e /prioridade', () => {
  it('atribui, troca e remove o responsável, guardando os nomes no histórico', async () => {
    const demanda = await novaDemanda({ responsavelId: null });
    const atribuir = await requisitar(api, 'PATCH', `/demandas/${demanda.id}/responsavel`, {
      token: token.bruno, corpo: { responsavelId: 4 },
    });
    assert.equal(atribuir.status, 200);
    assert.equal(atribuir.corpo.responsavelNome, 'Diego Membro');

    const trocar = await requisitar(api, 'PATCH', `/demandas/${demanda.id}/responsavel`, {
      token: token.bruno, corpo: { responsavelId: 2 },
    });
    assert.equal(trocar.corpo.responsavelNome, 'Bruno Líder');

    const remover = await requisitar(api, 'PATCH', `/demandas/${demanda.id}/responsavel`, {
      token: token.bruno, corpo: { responsavelId: null },
    });
    assert.equal(remover.corpo.responsavelId, null);

    assert.deepEqual((await historicoDe(demanda.id)).slice(1), [
      { campo: 'RESPONSAVEL', valor_anterior: null, valor_novo: 'Diego Membro', usuario_id: 2 },
      { campo: 'RESPONSAVEL', valor_anterior: 'Diego Membro', valor_novo: 'Bruno Líder', usuario_id: 2 },
      { campo: 'RESPONSAVEL', valor_anterior: 'Bruno Líder', valor_novo: null, usuario_id: 2 },
    ]);
  });

  it('recusa responsável de outro projeto', async () => {
    const demanda = await novaDemanda();
    const { status } = await requisitar(api, 'PATCH', `/demandas/${demanda.id}/responsavel`, {
      token: token.bruno, corpo: { responsavelId: 5 },
    });
    assert.equal(status, 400);
  });

  it('altera a prioridade e registra no histórico', async () => {
    const demanda = await novaDemanda({ prioridade: 'ALTA' });
    const { status, corpo } = await requisitar(api, 'PATCH', `/demandas/${demanda.id}/prioridade`, {
      token: token.bruno, corpo: { prioridade: 'CRITICA' },
    });
    assert.equal(status, 200);
    assert.equal(corpo.prioridade, 'CRITICA');
    assert.deepEqual((await historicoDe(demanda.id)).at(-1), {
      campo: 'PRIORIDADE', valor_anterior: 'ALTA', valor_novo: 'CRITICA', usuario_id: 2,
    });
  });

  it('o Membro não atribui responsável nem altera prioridade (2.1.3)', async () => {
    const atribuir = await requisitar(api, 'PATCH', '/demandas/1/responsavel', {
      token: token.diego, corpo: { responsavelId: 4 },
    });
    const priorizar = await requisitar(api, 'PATCH', '/demandas/1/prioridade', {
      token: token.diego, corpo: { prioridade: 'BAIXA' },
    });
    assert.equal(atribuir.status, 403);
    assert.equal(priorizar.status, 403);
  });

  it('o Líder não altera demandas de outra equipe (2.1.2)', async () => {
    const { status } = await requisitar(api, 'PATCH', '/demandas/7/prioridade', {
      token: token.bruno, corpo: { prioridade: 'BAIXA' },
    });
    assert.equal(status, 403);
  });
});

describe('POST /demandas/:id/cancelar - sem exclusão física (2.2.8)', () => {
  it('cancela, registra CANCELAMENTO e mantém a demanda no banco', async () => {
    const demanda = await novaDemanda();
    await mudarStatus(demanda.id, 'EM_ANDAMENTO');
    const { status, corpo } = await requisitar(api, 'POST', `/demandas/${demanda.id}/cancelar`, { token: token.bruno });
    assert.equal(status, 200);
    assert.equal(corpo.status, 'CANCELADA');

    assert.deepEqual((await historicoDe(demanda.id)).at(-1), {
      campo: 'CANCELAMENTO', valor_anterior: 'EM_ANDAMENTO', valor_novo: 'CANCELADA', usuario_id: 2,
    });
    // A demanda continua existindo e consultável.
    assert.equal((await requisitar(api, 'GET', `/demandas/${demanda.id}`, { token: token.bruno })).status, 200);
  });

  it('não cancela demanda concluída (409)', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/demandas/4/cancelar', { token: token.bruno });
    assert.equal(status, 409);
    assert.equal(corpo.erro, 'Uma demanda concluída não pode mudar de status, nem mesmo ser cancelada.');
  });

  it('cancelar pelo PATCH de status também registra CANCELAMENTO', async () => {
    const demanda = await novaDemanda();
    const { status } = await mudarStatus(demanda.id, 'CANCELADA');
    assert.equal(status, 200);
    assert.equal((await historicoDe(demanda.id)).at(-1)?.campo, 'CANCELAMENTO');
  });

  it('o Membro não cancela (2.1.3)', async () => {
    const pelaRota = await requisitar(api, 'POST', '/demandas/1/cancelar', { token: token.diego });
    const peloStatus = await mudarStatus(1, 'CANCELADA', token.diego);
    assert.equal(pelaRota.status, 403);
    assert.equal(peloStatus.status, 403);
  });

  it('não existe rota DELETE: a demanda continua lá', async () => {
    const { status } = await requisitar(api, 'DELETE', '/demandas/1', { token: token.ana });
    assert.equal(status, 404);
    assert.equal((await requisitar(api, 'GET', '/demandas/1', { token: token.ana })).status, 200);
  });
});

describe('Transação única: demanda e histórico gravam juntos (2.2.7)', () => {
  it('se o histórico não puder ser gravado, a alteração da demanda é desfeita', async () => {
    const demanda = await novaDemanda({ prioridade: 'BAIXA' });

    // Gatilho que faz o INSERT no histórico falhar - simula uma pane no meio da operação.
    // A condição fica no WHEN (onde NEW se escreve sem dois-pontos), para o
    // driver não confundir ":NEW" com um parâmetro de bind.
    await consultarBancoDeTeste(`
      CREATE OR REPLACE TRIGGER falha_simulada
      BEFORE INSERT ON historico_demanda FOR EACH ROW
      WHEN (NEW.campo = 'PRIORIDADE')
      BEGIN
        RAISE_APPLICATION_ERROR(-20001, 'falha simulada no histórico');
      END;`);
    try {
      const { status } = await requisitar(api, 'PATCH', `/demandas/${demanda.id}/prioridade`, {
        token: token.bruno, corpo: { prioridade: 'CRITICA' },
      });
      assert.equal(status, 500);
    } finally {
      await consultarBancoDeTeste('DROP TRIGGER falha_simulada');
    }

    const [linha] = await consultarBancoDeTeste<{ prioridade: string }[]>(
      'SELECT prioridade FROM demandas WHERE id = :1', [demanda.id],
    );
    assert.equal(linha?.prioridade, 'BAIXA', 'a prioridade não pode ter mudado sem o registro no histórico');
  });
});
