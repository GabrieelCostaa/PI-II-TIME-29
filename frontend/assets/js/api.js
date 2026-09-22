/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/api.js
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Cliente HTTP compartilhado pelas telas. Concentra em um só lugar a
 *            URL base da API, o envio do token de autenticação e o tratamento
 *            das mensagens de erro devolvidas pelo backend.
 *
 *            Issue #16: em uso de verdade a partir da integração das telas com
 *            a API (Login, Dashboard, Listagem).
 */

const API_BASE = 'http://localhost:3000/api';
const CHAVE_TOKEN = 'pi2_token';
const CHAVE_USUARIO = 'pi2_usuario';

/** Guarda o token e os dados do usuário após o login. */
function salvarSessao(token, usuario) {
  localStorage.setItem(CHAVE_TOKEN, token);
  localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
}

/** Devolve o usuário autenticado, ou null se não houver sessão. */
function usuarioAtual() {
  const bruto = localStorage.getItem(CHAVE_USUARIO);
  return bruto ? JSON.parse(bruto) : null;
}

/** Encerra a sessão e volta para a tela de login. */
function encerrarSessao() {
  localStorage.removeItem(CHAVE_TOKEN);
  localStorage.removeItem(CHAVE_USUARIO);
  window.location.href = 'index.html';
}

/**
 * Faz uma requisição à API já com o token e o Content-Type corretos.
 * Em caso de erro, lança um Error com a mensagem vinda do backend - assim a tela
 * pode simplesmente exibi-la no componente .alerta--erro.
 */
async function requisitar(caminho, opcoes = {}) {
  const token = localStorage.getItem(CHAVE_TOKEN);

  const resposta = await fetch(`${API_BASE}${caminho}`, {
    ...opcoes,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opcoes.headers,
    },
  });

  // Token expirado/inválido: só faz sentido encerrar a sessão se HAVIA um
  // token sendo enviado - aí sim a pessoa estava autenticada e deixou de
  // estar. Sem token, o 401 é uma falha de autenticação comum (e-mail/senha
  // errados em POST /auth/login, ou uma rota protegida acessada sem estar
  // logado) - encerrarSessao() e o redirecionamento fariam a página recarregar
  // antes de quem chamou conseguir mostrar a mensagem real do backend
  // ("E-mail ou senha inválidos.") na tela.
  if (resposta.status === 401 && token) {
    encerrarSessao();
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  const corpo = resposta.status === 204 ? null : await resposta.json();

  if (!resposta.ok) {
    throw new Error(corpo?.erro ?? 'Não foi possível concluir a operação.');
  }

  return corpo;
}

const api = {
  get: (caminho) => requisitar(caminho),
  post: (caminho, dados) => requisitar(caminho, { method: 'POST', body: JSON.stringify(dados) }),
  put: (caminho, dados) => requisitar(caminho, { method: 'PUT', body: JSON.stringify(dados) }),
  patch: (caminho, dados) => requisitar(caminho, { method: 'PATCH', body: JSON.stringify(dados) }),
  // Não existe api.delete: o escopo (2.2.8) proíbe a exclusão física de demandas.
};
