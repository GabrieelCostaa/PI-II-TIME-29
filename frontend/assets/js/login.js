/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/login.js
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Validações em JavaScript da tela de Login (Reunião 3, item 2.1).
 *
 *            Este arquivo só roda no navegador da pessoa e não depende de
 *            nenhum servidor: ele não faz nenhuma chamada de rede. Por isso,
 *            funciona independente do backend em Node.js já existir ou não -
 *            a parte que um dia vai chamar a API está comentada no final
 *            deste arquivo, esperando a etapa em que ela for liberada.
 *
 *            Validações aplicadas (Reunião 3, seção 2.1), e por quê cada uma
 *            faz sentido nesta tela específica:
 *              - Campos obrigatórios vazios: sem e-mail ou sem senha, não dá
 *                pra tentar entrar.
 *              - Formato de e-mail: confere um "algo@algo.algo" básico.
 *              - Tamanho mínimo de senha: a Reunião 3 pede "regras de senha,
 *                conforme decisão da equipe". Como esta é a tela de LOGIN (e
 *                não uma tela de criar conta), não faz sentido exigir aqui
 *                letra maiúscula/número/símbolo - isso seria checar se a
 *                senha que a pessoa já tem "foi bem escolhida", o que não é
 *                papel do login. Então a única regra aplicada é um tamanho
 *                mínimo (6 caracteres), só para recusar entradas claramente
 *                incompletas antes mesmo de gastar uma tentativa de login.
 */

(function () {
  'use strict';

  var TAMANHO_MINIMO_SENHA = 6;

  var formulario = document.getElementById('form-login');
  var campoEmail = document.getElementById('email');
  var campoSenha = document.getElementById('senha');
  var areaErro = document.getElementById('erro');

  /** Mostra uma mensagem no componente .alerta--erro do padrão visual. */
  function mostrarErro(mensagem) {
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  /** Esconde a mensagem de erro e limpa o texto. */
  function limparErro() {
    areaErro.hidden = true;
    areaErro.textContent = '';
  }

  /**
   * Validação simples do formato do e-mail: exige algo antes do "@", algo
   * depois do "@", e um "." depois disso (ex.: nome@dominio.com).
   */
  function pareceEmail(valor) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
  }

  /** Confere se a senha tem o tamanho mínimo exigido nesta tela. */
  function senhaTemTamanhoValido(valor) {
    return valor.length >= TAMANHO_MINIMO_SENHA;
  }

  formulario.addEventListener('submit', function (evento) {
    evento.preventDefault();
    limparErro();

    var email = campoEmail.value.trim();
    var senha = campoSenha.value;

    // 1) Campos obrigatórios vazios.
    if (!email || !senha) {
      mostrarErro('Informe o e-mail e a senha.');
      (email ? campoSenha : campoEmail).focus();
      return;
    }

    // 2) Formato do e-mail.
    if (!pareceEmail(email)) {
      mostrarErro('Informe um e-mail válido, no formato nome@dominio.com.');
      campoEmail.focus();
      return;
    }

    // 3) Tamanho mínimo da senha.
    if (!senhaTemTamanhoValido(senha)) {
      mostrarErro('A senha deve ter pelo menos ' + TAMANHO_MINIMO_SENHA + ' caracteres.');
      campoSenha.focus();
      return;
    }

    /* Quando a API existir, troca a linha abaixo por uma chamada real
       (api.post('/auth/login', ...)), ver comentário completo em versões
       anteriores deste arquivo / docs/API.md. Por enquanto, qualquer
       preenchimento que passe nas validações acima entra. */
    window.location.href = 'dashboard.html';
  });

  [campoEmail, campoSenha].forEach(function (campo) {
    campo.addEventListener('input', limparErro);
  });
})();