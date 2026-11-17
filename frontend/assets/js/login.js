/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/login.js
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Validações e envio da tela de Login (Reunião 3, item 2.1) e
 *            integração com a API (Reunião 5, item 2.2 - issue #16).
 *
 *            Fluxo:
 *              1) Validações em JavaScript (Reunião 3): campos obrigatórios,
 *                 formato do e-mail e tamanho mínimo da senha. Elas poupam uma
 *                 viagem ao servidor, mas NÃO substituem a validação do
 *                 backend, que rejeita o mesmo (400) mesmo se a requisição não
 *                 vier desta tela.
 *              2) POST /auth/login com e-mail e senha (assets/js/api.js).
 *              3) Sucesso (200): guarda token + usuário (salvarSessao) e vai
 *                 para o Dashboard. As demais telas leem essa sessão
 *                 (assets/js/sessao.js) e enviam o token em cada requisição.
 *              4) Erro: a mensagem devolvida pela API (400, 401, 404...) ou a
 *                 de "servidor fora do ar" aparece na própria tela, no
 *                 componente .alerta--erro do padrão visual - e não só no
 *                 console.
 *
 *            Depende de api.js e sessao.js, carregados antes deste arquivo.
 */

(function () {
  'use strict';

  var TAMANHO_MINIMO_SENHA = 6;

  var formulario = document.getElementById('form-login');
  var campoEmail = document.getElementById('email');
  var campoSenha = document.getElementById('senha');
  var areaErro = document.getElementById('erro');
  var areaAviso = document.getElementById('aviso');
  var botao = formulario.querySelector('button[type="submit"]');
  var textoBotao = botao.textContent;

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

  /** Mostra uma mensagem informativa (.alerta--info) acima do formulário. */
  function mostrarAviso(mensagem) {
    areaAviso.textContent = mensagem;
    areaAviso.hidden = false;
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

  /**
   * Traduz a falha da API na mensagem exibida ao usuário. O texto vindo do
   * backend (400 e 401) já é claro e é mostrado como está; os demais casos
   * ganham um contexto para o usuário saber o que fazer.
   *   status 0   -> API desligada / sem rede (api.js já escreve a mensagem)
   *   400        -> campo ausente ou inválido
   *   401        -> e-mail ou senha incorretos
   *   404        -> rota de login não encontrada (URL da API errada)
   *   5xx        -> falha interna do servidor
   */
  function mensagemDoErro(erro) {
    switch (erro.status) {
      case 404:
        return 'Serviço de login não encontrado (404). Confira o endereço da API em api.js.';
      case 500:
      case 502:
      case 503:
        return 'O servidor teve um problema ao processar o login. Tente novamente em instantes.';
      default:
        return erro.message || 'Não foi possível entrar. Tente novamente.';
    }
  }

  /** Libera o botão depois de uma tentativa que não deu certo. */
  function liberarBotao() {
    botao.disabled = false;
    botao.textContent = textoBotao;
  }

  /**
   * Quando já existe uma sessão válida (a pessoa voltou para a tela de login),
   * o cabeçalho passa a mostrar o nome do usuário e o menu, e um aviso oferece
   * seguir para o Dashboard. O formulário continua disponível para entrar com
   * outra conta - útil para alternar entre os três perfis.
   */
  function mostrarSessaoExistente() {
    var usuario = usuarioAtual();

    document.getElementById('usuario-nome').textContent =
      usuario.nome + ' · ' + sessao.rotuloPerfil(usuario);
    document.getElementById('bloco-usuario').hidden = false;

    // Membro da Equipe não cria demandas (API devolve 403): esconde o atalho.
    if (usuario.perfil === 'MEMBRO_EQUIPE') {
      document.getElementById('link-nova-demanda').hidden = true;
    }

    document.getElementById('sair').addEventListener('click', function (evento) {
      evento.preventDefault();
      encerrarSessao();
    });

    // .alerta é um flex container: texto e link precisam ficar dentro de um
    // único <span>, senão viram duas colunas lado a lado.
    var conteudo = document.createElement('span');
    conteudo.appendChild(
      document.createTextNode('Você já está conectado como ' + usuario.nome + '. '),
    );
    var link = document.createElement('a');
    link.href = 'dashboard.html';
    link.textContent = 'Ir para o Dashboard';
    conteudo.appendChild(link);
    areaAviso.textContent = '';
    areaAviso.appendChild(conteudo);
    areaAviso.hidden = false;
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

    // 4) Credenciais de verdade contra a API. O botão fica desabilitado
    // durante a requisição para não deixar a pessoa clicar "Entrar" várias
    // vezes enquanto a primeira chamada ainda não voltou.
    botao.disabled = true;
    botao.textContent = 'Entrando…';

    // Descarta qualquer sessão antiga ANTES de chamar a API: um token vencido
    // seria enviado junto, e o api.js trataria o 401 como "sessão expirada"
    // (recarregando a página) em vez de mostrar "E-mail ou senha inválidos".
    limparSessao();

    api
      .post('/auth/login', { email: email, senha: senha })
      .then(function (resposta) {
        if (!resposta || !resposta.token || !resposta.usuario) {
          throw new Error('Resposta inesperada do servidor. Tente novamente.');
        }
        salvarSessao(resposta.token, resposta.usuario);
        window.location.href = 'dashboard.html';
      })
      .catch(function (erro) {
        mostrarErro(mensagemDoErro(erro));
        liberarBotao();
      });
  });

  [campoEmail, campoSenha].forEach(function (campo) {
    campo.addEventListener('input', limparErro);
  });

  // Ao abrir a tela: mostra o motivo de um logout forçado (ex.: sessão
  // expirada) ou, se a sessão ainda vale, quem está conectado.
  var avisoPendente = sessao.lerAviso();
  if (sessao.valida()) {
    mostrarSessaoExistente();
  } else {
    // Sessão vencida ou corrompida: apaga o que sobrou no navegador.
    limparSessao();
    if (avisoPendente) mostrarAviso(avisoPendente);
  }
})();