/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/tests/autenticacao.test.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Testes de integração da autenticação e das permissões por perfil
 *            (card #11 - escopo 2.1, 2.1.1, 2.1.2 e 2.1.3).
 *
 *            Cenário do seed: Bruno (Líder) e Diego (Membro) pertencem ao projeto 1,
 *            Portal do Aluno; Carla (Líder) e Elisa (Membro), ao projeto 2,
 *            Aplicativo de Vendas. Ana é a Administradora e não precisa de vínculo.
 */

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import {
  type ApiDeTeste,
  SEGREDO_JWT_TESTE,
  SENHA_SEED,
  USUARIOS,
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

describe('POST /auth/login', () => {
  it('devolve o token e apenas id, nome e perfil do usuário', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/auth/login', {
      corpo: { email: USUARIOS.ana, senha: SENHA_SEED },
    });
    assert.equal(status, 200);
    assert.equal(typeof corpo.token, 'string');
    // Nem e-mail, nem hash de senha: o frontend só precisa saber quem é e o perfil.
    assert.deepEqual(corpo.usuario, { id: 1, nome: 'Ana Administradora', perfil: 'ADMINISTRADOR' });
  });

  it('o token carrega id, nome e perfil, que é o que o middleware autenticar lê', async () => {
    const payload = jwt.verify(token.bruno, SEGREDO_JWT_TESTE) as jwt.JwtPayload;
    assert.equal(payload.id, 2);
    assert.equal(payload.perfil, 'LIDER_PROJETO');
    assert.ok(payload.exp, 'o token precisa expirar');
  });

  it('não diferencia maiúsculas no e-mail', async () => {
    const { status } = await requisitar(api, 'POST', '/auth/login', {
      corpo: { email: '  ADMIN@Time29.com ', senha: SENHA_SEED },
    });
    assert.equal(status, 200);
  });

  it('devolve os nomes com acento corretos (regressão da dupla codificação do seed)', async () => {
    const { corpo } = await requisitar(api, 'POST', '/auth/login', {
      corpo: { email: USUARIOS.bruno, senha: SENHA_SEED },
    });
    assert.equal(corpo.usuario.nome, 'Bruno Líder');
  });

  it('recusa senha errada com 401 e mensagem genérica', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/auth/login', {
      corpo: { email: USUARIOS.ana, senha: 'senha-errada' },
    });
    assert.equal(status, 401);
    assert.equal(corpo.erro, 'E-mail ou senha inválidos.');
  });

  it('responde igual para e-mail inexistente, sem revelar se ele está cadastrado', async () => {
    const { status, corpo } = await requisitar(api, 'POST', '/auth/login', {
      corpo: { email: 'ninguem@time29.com', senha: SENHA_SEED },
    });
    assert.equal(status, 401);
    assert.equal(corpo.erro, 'E-mail ou senha inválidos.');
  });

  it('recusa usuário inativo com a mesma mensagem', async () => {
    await consultarBancoDeTeste('UPDATE usuarios SET ativo = FALSE WHERE id = 5');
    try {
      const { status, corpo } = await requisitar(api, 'POST', '/auth/login', {
        corpo: { email: USUARIOS.elisa, senha: SENHA_SEED },
      });
      assert.equal(status, 401);
      assert.equal(corpo.erro, 'E-mail ou senha inválidos.');
    } finally {
      await consultarBancoDeTeste('UPDATE usuarios SET ativo = TRUE WHERE id = 5');
    }
  });

  it('exige e-mail e senha', async () => {
    const semNada = await requisitar(api, 'POST', '/auth/login');
    assert.equal(semNada.status, 400);

    const semSenha = await requisitar(api, 'POST', '/auth/login', { corpo: { email: USUARIOS.ana } });
    assert.equal(semSenha.status, 400);
    assert.equal(semSenha.corpo.erro, 'O campo "senha" é obrigatório.');
  });
});

describe('Middleware de autenticação', () => {
  it('recusa requisição sem token', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/projetos');
    assert.equal(status, 401);
    assert.equal(corpo.erro, 'Token de acesso não informado.');
  });

  it('recusa token adulterado', async () => {
    const { status } = await requisitar(api, 'GET', '/projetos', { token: token.ana + 'x' });
    assert.equal(status, 401);
  });

  it('recusa token assinado com outro segredo - não dá para forjar um Administrador', async () => {
    const forjado = jwt.sign({ id: 1, nome: 'Invasor', perfil: 'ADMINISTRADOR' }, 'outro-segredo');
    const { status } = await requisitar(api, 'GET', '/usuarios', { token: forjado });
    assert.equal(status, 401);
  });

  it('recusa token expirado', async () => {
    const expirado = jwt.sign(
      { id: 1, nome: 'Ana Administradora', perfil: 'ADMINISTRADOR', exp: Math.floor(Date.now() / 1000) - 60 },
      SEGREDO_JWT_TESTE,
    );
    const { status, corpo } = await requisitar(api, 'GET', '/projetos', { token: expirado });
    assert.equal(status, 401);
    assert.equal(corpo.erro, 'Token de acesso inválido ou expirado.');
  });
});

describe('GET /projetos - recorte por perfil', () => {
  const nomes = async (t: string) =>
    (await requisitar(api, 'GET', '/projetos', { token: t })).corpo.map((p: { nome: string }) => p.nome);

  it('Administrador vê todos os projetos (2.1.1)', async () => {
    assert.deepEqual(await nomes(token.ana), ['Aplicativo de Vendas', 'Portal do Aluno']);
  });

  it('Líder vê apenas os projetos aos quais está vinculado (2.1.2)', async () => {
    assert.deepEqual(await nomes(token.bruno), ['Portal do Aluno']);
    assert.deepEqual(await nomes(token.carla), ['Aplicativo de Vendas']);
  });

  it('Membro vê apenas os projetos aos quais está vinculado (2.1.3)', async () => {
    assert.deepEqual(await nomes(token.diego), ['Portal do Aluno']);
    assert.deepEqual(await nomes(token.elisa), ['Aplicativo de Vendas']);
  });
});

describe('GET /projetos/:id/membros', () => {
  it('lista os integrantes do projeto para o seletor de responsável', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/projetos/1/membros', { token: token.bruno });
    assert.equal(status, 200);
    assert.deepEqual(corpo, [
      { id: 2, nome: 'Bruno Líder', perfil: 'LIDER_PROJETO' },
      { id: 4, nome: 'Diego Membro', perfil: 'MEMBRO_EQUIPE' },
    ]);
  });

  it('responde 404 para projeto de outra equipe, como se ele não existisse', async () => {
    const outraEquipe = await requisitar(api, 'GET', '/projetos/2/membros', { token: token.diego });
    const inexistente = await requisitar(api, 'GET', '/projetos/99/membros', { token: token.ana });
    assert.equal(outraEquipe.status, 404);
    assert.equal(inexistente.status, 404);
    assert.equal(outraEquipe.corpo.erro, inexistente.corpo.erro);
  });

  it('recusa identificador inválido com 400', async () => {
    const { status } = await requisitar(api, 'GET', '/projetos/abc/membros', { token: token.ana });
    assert.equal(status, 400);
  });
});

describe('GET /usuarios - exclusivo do Administrador (2.1.1)', () => {
  it('Administrador recebe todos os usuários, sem o hash da senha', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/usuarios', { token: token.ana });
    assert.equal(status, 200);
    assert.equal(corpo.length, 5);
    for (const usuario of corpo) {
      assert.equal('senhaHash' in usuario || 'senha_hash' in usuario, false);
    }
  });

  it('Líder e Membro recebem 403', async () => {
    for (const t of [token.bruno, token.diego]) {
      const { status } = await requisitar(api, 'GET', '/usuarios', { token: t });
      assert.equal(status, 403);
    }
  });
});

describe('Rotas inexistentes', () => {
  it('respondem 404 no formato padrão de erro', async () => {
    const { status, corpo } = await requisitar(api, 'GET', '/nao-existe', { token: token.ana });
    assert.equal(status, 404);
    assert.equal(corpo.erro, 'Rota não encontrada.');
  });
});
