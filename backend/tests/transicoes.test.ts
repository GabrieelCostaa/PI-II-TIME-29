/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/transicoes.test.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Testes da máquina de estados (domain/transicoes.ts) contra o texto do
 *            escopo, seção 2.2.4. Não usam banco nem API: conferem a regra pura.
 *
 *            O teste percorre TODAS as 25 combinações de status de origem e de
 *            destino. Assim, qualquer transição acrescentada ou removida por engano
 *            na tabela quebra o teste - não só as que alguém lembrou de testar.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PerfilUsuario, StatusDemanda } from '../src/domain/enums.js';
import {
  motivoTransicaoInvalida,
  perfilPodeTransicionar,
  transicaoEhValida,
} from '../src/domain/transicoes.js';

const TODOS = Object.values(StatusDemanda);

/** As transições do escopo 2.2.4, transcritas do documento. */
const PERMITIDAS_PELO_ESCOPO = new Set([
  'ABERTA>EM_ANDAMENTO',        // Aberta → Em andamento
  'EM_ANDAMENTO>EM_REVISAO',    // Em andamento → Em revisão
  'EM_REVISAO>CONCLUIDA',       // Em revisão → Concluída
  'EM_REVISAO>EM_ANDAMENTO',    // Em revisão → Em andamento
  // "Qualquer status → Cancelada", desde que a demanda ainda não esteja concluída
  'ABERTA>CANCELADA',
  'EM_ANDAMENTO>CANCELADA',
  'EM_REVISAO>CANCELADA',
]);

/** 2.2.4: "O Membro da Equipe poderá realizar apenas as transições de Aberta para
 *  Em andamento e de Em andamento para Em revisão." */
const PERMITIDAS_AO_MEMBRO = new Set(['ABERTA>EM_ANDAMENTO', 'EM_ANDAMENTO>EM_REVISAO']);

describe('Máquina de estados - escopo 2.2.4', () => {
  it('aceita exatamente as transições do escopo, nas 25 combinações possíveis', () => {
    for (const de of TODOS) {
      for (const para of TODOS) {
        const esperado = PERMITIDAS_PELO_ESCOPO.has(`${de}>${para}`);
        assert.equal(transicaoEhValida(de, para), esperado, `${de} -> ${para}`);
      }
    }
  });

  it('não permite concluir direto de Em andamento, e a mensagem explica por quê', () => {
    assert.equal(transicaoEhValida('EM_ANDAMENTO', 'CONCLUIDA'), false);
    assert.equal(
      motivoTransicaoInvalida('EM_ANDAMENTO', 'CONCLUIDA'),
      'A demanda precisa passar por Em revisão antes de ser concluída.',
    );
  });

  it('não permite voltar de Em andamento para Aberta', () => {
    assert.equal(transicaoEhValida('EM_ANDAMENTO', 'ABERTA'), false);
    assert.equal(
      motivoTransicaoInvalida('EM_ANDAMENTO', 'ABERTA'),
      'A demanda não pode retornar de Em andamento para Aberta.',
    );
  });

  it('trata Concluída e Cancelada como finais - nem o cancelamento sai delas', () => {
    for (const para of TODOS) {
      assert.equal(transicaoEhValida('CONCLUIDA', para), false, `CONCLUIDA -> ${para}`);
      assert.equal(transicaoEhValida('CANCELADA', para), false, `CANCELADA -> ${para}`);
    }
  });
});

describe('Transições por perfil - escopo 2.2.4 e 2.1.3', () => {
  it('Membro da Equipe executa somente as duas transições dele', () => {
    for (const de of TODOS) {
      for (const para of TODOS) {
        const esperado = PERMITIDAS_AO_MEMBRO.has(`${de}>${para}`);
        assert.equal(perfilPodeTransicionar(PerfilUsuario.MEMBRO_EQUIPE, de, para), esperado, `${de} -> ${para}`);
      }
    }
  });

  it('Administrador e Líder executam todas as transições do fluxo, e nenhuma fora dele', () => {
    for (const perfil of [PerfilUsuario.ADMINISTRADOR, PerfilUsuario.LIDER_PROJETO]) {
      for (const de of TODOS) {
        for (const para of TODOS) {
          assert.equal(perfilPodeTransicionar(perfil, de, para), transicaoEhValida(de, para), `${perfil}: ${de} -> ${para}`);
        }
      }
    }
  });
});
