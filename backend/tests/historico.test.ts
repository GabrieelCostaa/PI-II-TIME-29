/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/historico.test.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Testes das frases do histórico de alterações (domain/historico.ts),
 *            a começar pelos dois exemplos literais do escopo, seção 2.2.7.
 *            Não usam banco nem API.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CampoHistorico } from '../src/domain/enums.js';
import { descreverAlteracao } from '../src/domain/historico.js';

function frase(usuarioNome: string, campo: CampoHistorico, valorAnterior: string | null, valorNovo: string | null) {
  return descreverAlteracao({ usuarioNome, campo, valorAnterior, valorNovo });
}

describe('Frases do histórico - escopo 2.2.7', () => {
  it('reproduz os exemplos do escopo, palavra por palavra', () => {
    assert.equal(
      frase('João', 'STATUS', 'ABERTA', 'EM_ANDAMENTO'),
      'João alterou o status da demanda de Aberta para Em andamento.',
    );
    assert.equal(
      frase('Maria', 'STATUS', 'EM_ANDAMENTO', 'EM_REVISAO'),
      'Maria alterou o status da demanda de Em andamento para Em revisão.',
    );
  });

  it('descreve os demais campos que o escopo manda registrar', () => {
    assert.equal(
      frase('Bruno Líder', 'PRIORIDADE', 'ALTA', 'CRITICA'),
      'Bruno Líder alterou a prioridade da demanda de Alta para Crítica.',
    );
    assert.equal(
      frase('Bruno Líder', 'CANCELAMENTO', 'EM_ANDAMENTO', 'CANCELADA'),
      'Bruno Líder cancelou a demanda, que estava Em andamento.',
    );
    assert.equal(
      frase('Ana Administradora', 'PRAZO_FINALIZACAO', '2026-09-04', '2026-09-11'),
      'Ana Administradora alterou o prazo de finalização de 04/09/2026 para 11/09/2026.',
    );
    assert.equal(frase('Bruno Líder', 'CRIACAO', null, 'ABERTA'), 'Bruno Líder criou a demanda.');
  });

  it('distingue atribuir, trocar e remover o responsável', () => {
    assert.equal(frase('Bruno Líder', 'RESPONSAVEL', null, 'Diego Membro'), 'Bruno Líder atribuiu a demanda a Diego Membro.');
    assert.equal(
      frase('Bruno Líder', 'RESPONSAVEL', 'Diego Membro', 'Bruno Líder'),
      'Bruno Líder alterou o responsável da demanda de Diego Membro para Bruno Líder.',
    );
    assert.equal(
      frase('Bruno Líder', 'RESPONSAVEL', 'Diego Membro', null),
      'Bruno Líder removeu Diego Membro como responsável pela demanda.',
    );
  });

  it('distingue definir, alterar e remover o prazo', () => {
    assert.equal(frase('Carla Líder', 'PRAZO_FINALIZACAO', null, '2026-10-13'), 'Carla Líder definiu o prazo de finalização para 13/10/2026.');
    assert.equal(frase('Carla Líder', 'PRAZO_FINALIZACAO', '2026-10-13', null), 'Carla Líder removeu o prazo de finalização, que era 13/10/2026.');
  });

  it('mostra o rótulo, nunca a chave do enum', () => {
    const texto = frase('Carla Líder', 'TIPO', 'MELHORIA', 'DOCUMENTACAO');
    assert.equal(texto, 'Carla Líder alterou o tipo da demanda de Melhoria para Documentação.');
    assert.doesNotMatch(texto, /DOCUMENTACAO|MELHORIA/);
  });
});
