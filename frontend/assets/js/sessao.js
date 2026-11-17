/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/sessao.js
 * Autor: Murilo Joaquim (@mu12348)
 * Coautor: Henrique Monteiro (@HenriqueVMonteiro) - nome do usuário e botão
 *          "Sair" do cabeçalho passam a ser ligados aqui, uma vez, em vez de
 *          repetidos no script de cada tela.
 * Descrição: Mantém o usuário autenticado ao navegar pelo sistema (Reunião 5,
 *            item 2.2 - Login). Depende de api.js (precisa vir carregado antes).
 *
 *            Faz três coisas:
 *              1) GUARDA DE ROTA: nas telas internas, a tag
 *                   <script src="assets/js/sessao.js" data-exigir-login></script>
 *                 manda para o login quem não tem sessão ou cujo token (JWT)
 *                 já venceu. Sem o atributo (tela de Login), o arquivo só
 *                 oferece as funções abaixo e não redireciona ninguém.
 *              2) CABEÇALHO: escreve o nome do usuário, mostra o perfil ao lado,
 *                 liga o "Sair" e esconde o link "Nova demanda" para o Membro
 *                 da Equipe, que não tem a permissão CRIAR_DEMANDA
 *                 (docs/API.md - POST /demandas). Esconder é só conveniência
 *                 visual: quem barra de verdade é a API (403), e as regras
 *                 continuam todas no backend.
 *              3) AVISO ÚNICO: guarda/lê o motivo do último logout forçado
 *                 (ex.: "Sua sessão expirou") para a tela de Login exibir.
 */

(function () {
  'use strict';

  var CHAVE_AVISO = 'pi2_aviso';

  /** Rótulos de exibição dos perfis (escopo 2.1.1, 2.1.2 e 2.1.3). */
  var ROTULOS_PERFIL = {
    ADMINISTRADOR: 'Administrador',
    LIDER_PROJETO: 'Líder de Projeto',
    MEMBRO_EQUIPE: 'Membro da Equipe',
  };

  /**
   * Lê a data de expiração ("exp", em segundos) embutida no payload do JWT.
   * Só serve para decidir se vale a pena redirecionar; a validação de verdade
   * da assinatura e da validade continua sendo do backend.
   */
  function tokenExpirado(token) {
    try {
      var payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var dados = JSON.parse(decodeURIComponent(escape(atob(payload))));
      return typeof dados.exp === 'number' && dados.exp * 1000 <= Date.now();
    } catch (e) {
      // Token malformado: trata como inválido.
      return true;
    }
  }

  /** true quando há token + usuário gravados e o token ainda não venceu. */
  function sessaoValida() {
    var token = localStorage.getItem(CHAVE_TOKEN);
    return Boolean(token && usuarioAtual() && !tokenExpirado(token));
  }

  /** Devolve o aviso deixado por encerrarSessao() e o apaga (exibe uma vez). */
  function lerAviso() {
    try {
      var aviso = sessionStorage.getItem(CHAVE_AVISO);
      sessionStorage.removeItem(CHAVE_AVISO);
      return aviso;
    } catch (e) {
      return null;
    }
  }

  /** Nome legível do perfil do usuário logado ('' se não houver sessão). */
  function rotuloPerfil(usuario) {
    return usuario ? ROTULOS_PERFIL[usuario.perfil] || usuario.perfil : '';
  }

  // Funções que a tela de Login também usa.
  window.sessao = {
    valida: sessaoValida,
    lerAviso: lerAviso,
    rotuloPerfil: rotuloPerfil,
  };

  // O atributo data-exigir-login liga a guarda de rota.
  var script = document.currentScript;
  if (!script || !script.hasAttribute('data-exigir-login')) return;

  if (!sessaoValida()) {
    // Sem sessão (nunca entrou) ou token vencido: volta ao login. O aviso só
    // aparece quando havia uma sessão que deixou de valer.
    var tinhaSessao = Boolean(localStorage.getItem(CHAVE_TOKEN));
    limparSessao();
    try {
      if (tinhaSessao) sessionStorage.setItem(CHAVE_AVISO, 'Sua sessão expirou. Entre novamente.');
    } catch (e) {
      // sem sessionStorage: segue sem o aviso.
    }
    // Esconde a página até o redirecionamento acontecer, para não piscar
    // conteúdo (nem disparar chamadas à API) de quem não está autenticado.
    document.documentElement.hidden = true;
    window.location.replace('index.html');
    return;
  }

  document.addEventListener('DOMContentLoaded', function () {
    // A guarda acima já garantiu que existe sessão válida neste ponto.
    var usuario = usuarioAtual();

    // Nome e, logo depois, o perfil no componente .badge do padrão visual.
    var nome = document.getElementById('usuario-nome');
    if (nome) {
      nome.textContent = usuario.nome;
      var etiqueta = document.createElement('span');
      etiqueta.className = 'badge badge--tipo';
      etiqueta.id = 'usuario-perfil';
      etiqueta.textContent = rotuloPerfil(usuario);
      nome.insertAdjacentElement('afterend', etiqueta);
    }

    var sair = document.getElementById('sair');
    if (sair) {
      sair.addEventListener('click', function (evento) {
        evento.preventDefault();
        encerrarSessao();
      });
    }

    // Membro da Equipe não cria demandas: não mostra os atalhos de cadastro (o
    // link do menu e o botão "Nova demanda" da Listagem).
    if (usuario.perfil === 'MEMBRO_EQUIPE') {
      document.querySelectorAll('a[href="demanda-form.html"]').forEach(function (link) {
        link.hidden = true;
      });
    }
  });
})();