/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demanda-form-dados.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: GETs da tela de Cadastro/Edição de Demanda (cada integrante liga
 *            o GET das telas que fez). Preenche o seletor de Projeto
 *            (GET /projetos) e o de Responsável (GET /usuarios) e, no modo
 *            edição (demanda-form.html?id=N), carrega a demanda por
 *            GET /demandas/:id e preenche o formulário.
 *
 *            Este arquivo não envia nada: o cadastro (POST /demandas) é do
 *            Matheus Milanez, e gravar a edição depende de PUT /demandas/:id,
 *            que a API ainda não tem.
 */

(function () {
  'use strict';

  var ROTULOS_STATUS = {
    ABERTA: 'Aberta', EM_ANDAMENTO: 'Em andamento', EM_REVISAO: 'Em revisão',
    CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada',
  };

  var formulario = document.getElementById('demanda-form');
  var campos = {
    titulo: document.getElementById('c-titulo'),
    descricao: document.getElementById('c-descricao'),
    projeto: document.getElementById('c-projeto'),
    responsavel: document.getElementById('c-responsavel'),
    tipo: document.getElementById('c-tipo'),
    prioridade: document.getElementById('c-prioridade'),
    prazo: document.getElementById('c-prazo'),
  };

  function mostrarErro(mensagem) {
    var areaErro = document.getElementById('erro');
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  /** Acrescenta uma <option> por item { id, nome }, depois da primeira opção fixa. */
  function preencherSelecao(selecao, itens) {
    itens.forEach(function (item) {
      var opcao = document.createElement('option');
      opcao.value = item.id;
      opcao.textContent = item.nome;
      selecao.appendChild(opcao);
    });
  }

  /**
   * Seleciona um id no <select>, criando a opção se ela não veio da API. Sem
   * isso, um Líder (que não pode chamar GET /usuarios) editando uma demanda que
   * já tem responsável veria "Sem responsável" - o select cairia na 1ª opção.
   */
  function selecionar(selecao, id, nome) {
    if (id === null) {
      selecao.value = '';
      return;
    }
    var valor = String(id);
    var existe = Array.prototype.some.call(selecao.options, function (opcao) {
      return opcao.value === valor;
    });
    if (!existe) preencherSelecao(selecao, [{ id: valor, nome: nome }]);
    selecao.value = valor;
  }

  function carregarDemanda(demanda) {
    campos.titulo.value = demanda.titulo;
    campos.descricao.value = demanda.descricao || '';
    selecionar(campos.projeto, demanda.projetoId, demanda.projetoNome);
    selecionar(campos.responsavel, demanda.responsavelId, demanda.responsavelNome);
    campos.tipo.value = demanda.tipo;
    campos.prioridade.value = demanda.prioridade;
    campos.prazo.value = demanda.prazoFinalizacao || '';

    document.title = 'Editar demanda #' + demanda.id + ' — Demandas TIME 29';
    document.getElementById('titulo-pagina').textContent = 'Editar demanda #' + demanda.id;
    document.getElementById('subtitulo-pagina').textContent =
      'Status atual: ' + ROTULOS_STATUS[demanda.status] +
      '. Mudanças de status são feitas na tela de detalhes.';
    document.getElementById('aviso-status').hidden = true;
    document.getElementById('botao-salvar').textContent = 'Salvar alterações';

    // O projeto não muda depois do cadastro: PUT /demandas/:id edita só título,
    // descrição, tipo e prazo (docs/API.md).
    campos.projeto.disabled = true;

    // Sem PUT /demandas/:id, o envio nativo recarregaria a página sem o ?id e a
    // pessoa perderia o que editou - avisa em vez de fingir que salvou.
    formulario.addEventListener('submit', function (evento) {
      evento.preventDefault();
      document.getElementById('aviso-edicao').hidden = false;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var usuario = usuarioAtual();
    document.getElementById('usuario-nome').textContent = usuario ? usuario.nome : '';
    document.getElementById('sair').addEventListener('click', function (evento) {
      evento.preventDefault();
      encerrarSessao();
    });

    var idDemanda = new URLSearchParams(window.location.search).get('id');

    // GET /usuarios é exclusivo do Administrador (docs/API.md): para Líder e
    // Membro volta 403 e o seletor fica só com "Sem responsável" - o
    // responsável é opcional no cadastro (2.2.5).
    var usuarios = api.get('/usuarios').catch(function () { return []; });

    Promise.all([api.get('/projetos'), usuarios])
      .then(function (respostas) {
        preencherSelecao(campos.projeto, respostas[0]);
        preencherSelecao(campos.responsavel, respostas[1]);
        if (idDemanda) {
          return api.get('/demandas/' + encodeURIComponent(idDemanda)).then(carregarDemanda);
        }
      })
      .catch(function (erro) {
        // Pediu para editar uma demanda que não carregou (inexistente, fora do
        // escopo do perfil): esconde o formulário para não parecer um cadastro novo.
        if (idDemanda) formulario.hidden = true;
        mostrarErro(erro.message);
      });
  });
})();
