/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demanda-form-dados.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Dados e modo edição da tela de Cadastro/Edição de Demanda.
 *
 *            - Seletor de Projeto: GET /projetos (já recortado pelo perfil).
 *            - Seletor de Responsável: GET /projetos/:id/membros do projeto
 *              escolhido - só quem está vinculado ao projeto pode ser
 *              responsável, e é a única lista que o Líder consegue consultar
 *              (GET /usuarios é só do Administrador).
 *            - Modo edição (demanda-form.html?id=N): carrega a demanda por
 *              GET /demandas/:id, preenche o formulário e grava as alterações
 *              (Reunião 5, item 3: edição, responsável, prioridade e prazo).
 *
 *            DIVISÃO COM demanda-form.js (Matheus Milanez): aquele arquivo faz
 *            as validações em JavaScript e o envio. No modo edição ele entrega
 *            os dados validados para `window.demandaEdicao.salvar`, definido
 *            aqui. O cadastro (POST /demandas) continua todo dele.
 *
 *            Depende de api.js, sessao.js (com data-exigir-login) e formatos.js.
 */

(function () {
  'use strict';

  var idDemanda = new URLSearchParams(window.location.search).get('id');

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

  /**
   * Demanda carregada no modo edição. É com ela que o formulário é comparado
   * para enviar só o que mudou; é trocada pela resposta da API a cada gravação.
   */
  var demandaOriginal = null;

  /** Exibe no topo do formulário a mensagem de erro devolvida pela API. */
  function mostrarErro(mensagem) {
    var areaErro = document.getElementById('erro');
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  /** Troca as opções de um <select> pela opção fixa seguida dos itens { id, nome }. */
  function preencherSelecao(selecao, rotuloDaOpcaoFixa, itens) {
    selecao.textContent = '';
    [{ id: '', nome: rotuloDaOpcaoFixa }].concat(itens).forEach(function (item) {
      var opcao = document.createElement('option');
      opcao.value = item.id;
      opcao.textContent = item.nome;
      selecao.appendChild(opcao);
    });
  }

  /**
   * Seleciona um id no <select>, criando a opção se ela não veio da API. Sem
   * isso, uma demanda antiga cujo responsável saiu do projeto abriria como
   * "Sem responsável" - e salvar qualquer outro campo removeria o responsável.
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
    if (!existe) {
      var opcao = document.createElement('option');
      opcao.value = valor;
      opcao.textContent = nome;
      selecao.appendChild(opcao);
    }
    selecao.value = valor;
  }

  /** Carrega no seletor de Responsável os membros do projeto (ou esvazia, sem projeto). */
  function carregarResponsaveis(projetoId) {
    if (!projetoId) {
      preencherSelecao(campos.responsavel, 'Sem responsável', []);
      return Promise.resolve();
    }
    return api.get('/projetos/' + projetoId + '/membros').then(function (membros) {
      preencherSelecao(campos.responsavel, 'Sem responsável', membros);
    });
  }

  /**
   * Preenche o formulário com a demanda existente (?id= na URL) e guarda os valores
   * originais, para enviar depois só o que o usuário mudou.
   */
  function entrarNoModoEdicao(demanda) {
    demandaOriginal = demanda;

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
      'Status atual: ' + formatos.ROTULOS_STATUS[demanda.status] +
      '. Mudanças de status são feitas na tela de detalhes.';
    document.getElementById('aviso-status').hidden = true;
    document.getElementById('botao-salvar').textContent = 'Salvar alterações';
    document.getElementById('link-cancelar').href = 'demanda-detalhes.html?id=' + demanda.id;

    // A demanda não muda de projeto depois do cadastro (docs/API.md).
    campos.projeto.disabled = true;
  }

  /**
   * Grava as alterações do modo edição. Cada grupo de campos tem a sua rota:
   *   PUT   /demandas/:id               título, descrição, tipo e prazo
   *   PATCH /demandas/:id/prioridade
   *   PATCH /demandas/:id/responsavel
   * Só vai o que mudou, e a API registra cada alteração no histórico (2.2.7).
   * As rotas são chamadas em sequência: se uma for recusada, as seguintes não
   * são enviadas e a mensagem da API volta para o formulário mostrar.
   *
   * @param dados os mesmos campos do cadastro, já validados por demanda-form.js
   */
  function salvarEdicao(dados) {
    var caminho = '/demandas/' + demandaOriginal.id;
    var edicao = {};
    if (dados.titulo !== demandaOriginal.titulo) edicao.titulo = dados.titulo;
    if (dados.descricao !== (demandaOriginal.descricao || '')) edicao.descricao = dados.descricao;
    if (dados.tipo !== demandaOriginal.tipo) edicao.tipo = dados.tipo;
    if (dados.prazoFinalizacao !== demandaOriginal.prazoFinalizacao) {
      edicao.prazoFinalizacao = dados.prazoFinalizacao;
    }

    var envios = [];
    if (Object.keys(edicao).length > 0) {
      envios.push(function () {
        return api.put(caminho, edicao);
      });
    }
    if (dados.prioridade !== demandaOriginal.prioridade) {
      envios.push(function () {
        return api.patch(caminho + '/prioridade', { prioridade: dados.prioridade });
      });
    }
    if (dados.responsavelId !== demandaOriginal.responsavelId) {
      envios.push(function () {
        return api.patch(caminho + '/responsavel', { responsavelId: dados.responsavelId });
      });
    }

    var gravacao = envios.reduce(function (anterior, enviar) {
      return anterior.then(enviar).then(function (atualizada) {
        // Guarda o que a API já aceitou: se o envio seguinte falhar e a pessoa
        // tentar de novo, este não é repetido.
        demandaOriginal = atualizada;
      });
    }, Promise.resolve());

    return gravacao.then(function () {
      var destino = 'demanda-detalhes.html?id=' + demandaOriginal.id;
      window.location.href = envios.length > 0 ? destino + '&salvo=1' : destino;
    });
  }

  if (idDemanda) {
    // demanda-form.js consulta este objeto para saber que a tela está em modo edição.
    window.demandaEdicao = {
      salvar: salvarEdicao,
      prazoOriginal: function () {
        return demandaOriginal ? demandaOriginal.prazoFinalizacao : null;
      },
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    campos.projeto.addEventListener('change', function () {
      carregarResponsaveis(campos.projeto.value).catch(function (erro) {
        mostrarErro(erro.message);
      });
    });

    // Depois de um cadastro, form.reset() devolve o projeto para "Selecione o
    // projeto": os responsáveis do projeto anterior deixam de valer.
    formulario.addEventListener('reset', function () {
      preencherSelecao(campos.responsavel, 'Sem responsável', []);
    });

    api
      .get('/projetos')
      .then(function (projetos) {
        preencherSelecao(campos.projeto, 'Selecione o projeto', projetos);
        if (!idDemanda) return undefined;

        return api.get('/demandas/' + encodeURIComponent(idDemanda)).then(function (demanda) {
          return carregarResponsaveis(demanda.projetoId).then(function () {
            entrarNoModoEdicao(demanda);
          });
        });
      })
      .catch(function (erro) {
        // Pediu para editar uma demanda que não carregou (inexistente ou de um
        // projeto sem acesso): esconde o formulário para não parecer um cadastro novo.
        if (idDemanda) formulario.hidden = true;
        mostrarErro(erro.message);
      });
  });
})();
