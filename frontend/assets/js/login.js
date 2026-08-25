/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/login.js
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Comportamento da tela de entrada.
 *
 *            A Reunião 2 (item 9) não exige autenticação real, então aqui só há a
 *            validação de preenchimento e a ida para o Dashboard. Quando a API
 *            existir, o trecho marcado abaixo vira uma chamada a
 *            POST /api/auth/login: o token e o usuário são guardados por
 *            salvarSessao(), de assets/js/api.js, e a mesma área de erro passa a
 *            exibir a mensagem devolvida pelo backend.
 */

(function () {
  'use strict';

  var formulario = document.getElementById('form-login');
  var campoEmail = document.getElementById('email');
  var campoSenha = document.getElementById('senha');
  var areaErro   = document.getElementById('erro');

  function mostrarErro(mensagem) {
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  function limparErro() {
    areaErro.hidden = true;
    areaErro.textContent = '';
  }

  /**
   * Validação mínima do formato do e-mail. Serve para dar uma resposta imediata
   * ao usuário; quem valida de verdade é o backend, que é o único lado em que a
   * regra não pode ser contornada.
   */
  function pareceEmail(valor) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
  }

  formulario.addEventListener('submit', function (evento) {
    evento.preventDefault();
    limparErro();

    var email = campoEmail.value.trim();
    var senha = campoSenha.value;

    // Mensagens distintas: campo em branco é engano de preenchimento, e não uma
    // credencial recusada. Dizer "e-mail ou senha inválidos" para um campo vazio
    // manda o usuário procurar um erro que não existe.
    if (!email || !senha) {
      mostrarErro('Informe o e-mail e a senha.');
      (email ? campoSenha : campoEmail).focus();
      return;
    }

    if (!pareceEmail(email)) {
      mostrarErro('Informe um e-mail válido.');
      campoEmail.focus();
      return;
    }

    /* ------------------------------------------------------------------
     * A PARTIR DAQUI ENTRA A API (etapas seguintes)
     *
     *   api.post('/auth/login', { email: email, senha: senha })
     *     .then(function (resposta) {
     *       salvarSessao(resposta.token, resposta.usuario);
     *       window.location.href = 'dashboard.html';
     *     })
     *     .catch(function (erro) {
     *       // O backend devolve 401 com "E-mail ou senha inválidos."
     *       mostrarErro(erro.message);
     *       campoSenha.value = '';
     *       campoSenha.focus();
     *     });
     *
     * Nesta etapa, qualquer preenchimento válido entra.
     * ------------------------------------------------------------------ */
    window.location.href = 'dashboard.html';
  });

  // Some com o erro assim que o usuário começa a corrigir: manter a mensagem na
  // tela enquanto ele digita faz parecer que o problema continua.
  [campoEmail, campoSenha].forEach(function (campo) {
    campo.addEventListener('input', limparErro);
  });
})();
