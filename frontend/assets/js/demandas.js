/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demandas.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Liga a tela de Listagem de Demandas a GET /demandas (escopo 2.2.9
 *            e 2.3): filtros, busca textual e ordenação pelos seletores e
 *            pelos cabeçalhos da tabela. Cada linha leva à tela de detalhes.
 *
 *            O seletor de Projeto vem de GET /projetos e o de Responsável de
 *            GET /projetos/:id/membros de cada um desses projetos - as duas
 *            listas já chegam recortadas pelo perfil de quem está logado.
 *
 *            Depende de api.js, sessao.js (com data-exigir-login) e formatos.js.
 */

(function () {
  'use strict';

  var formulario = document.getElementById('f-form');
  var campoBusca = document.getElementById('f-busca');
  var campoStatus = document.getElementById('f-status');
  var campoPrioridade = document.getElementById('f-prioridade');
  var campoTipo = document.getElementById('f-tipo');
  var campoProjeto = document.getElementById('f-projeto');
  var campoResponsavel = document.getElementById('f-responsavel');
  var campoOrdenar = document.getElementById('f-ordenar');
  var corpoTabela = document.getElementById('corpo-tabela');
  var tabela = document.querySelector('.tabela');
  var tabelaVazia = document.getElementById('tabela-vazia');
  var contagem = document.getElementById('contagem');
  var areaErro = document.getElementById('erro');
  var cabecalhosOrdenaveis = document.querySelectorAll('.th--ordenavel');

  /** Exibe na tela a mensagem de erro da API (ex.: sessão expirada ou API fora do ar). */
  function mostrarErro(mensagem) {
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  /** <td> com um elemento ou um texto dentro. */
  function criarCelula(conteudo) {
    var celula = document.createElement('td');
    celula.append(conteudo);
    return celula;
  }

  /** <td> esmaecido para o que a demanda não tem ("Não atribuído", "Sem prazo"). */
  function criarCelulaVazia(texto) {
    var celula = criarCelula(texto);
    celula.className = 'texto-suave';
    return celula;
  }

  /** <time> com a data em DD/MM/AAAA e o valor original no atributo datetime. */
  function criarData(texto) {
    var tempo = document.createElement('time');
    tempo.dateTime = texto.slice(0, 10);
    tempo.textContent = formatos.data(texto);
    return tempo;
  }

  /** Monta a linha <tr> de uma demanda, na ordem de colunas do <thead>. */
  function criarLinha(demanda) {
    var link = document.createElement('a');
    link.href = 'demanda-detalhes.html?id=' + demanda.id;
    link.textContent = demanda.titulo;

    var linha = document.createElement('tr');
    linha.append(
      criarCelula(link),
      criarCelula(formatos.badgeTipo(demanda.tipo)),
      criarCelula(formatos.badgePrioridade(demanda.prioridade)),
      criarCelula(formatos.badgeStatus(demanda.status)),
      criarCelula(demanda.projetoNome),
      demanda.responsavelNome
        ? criarCelula(demanda.responsavelNome)
        : criarCelulaVazia('Não atribuído'),
      criarCelula(criarData(demanda.criadoEm)),
      demanda.prazoFinalizacao
        ? criarCelula(criarData(demanda.prazoFinalizacao))
        : criarCelulaVazia('Sem prazo'),
    );
    return linha;
  }

  /** Lê os seletores/campo de busca e monta a query string de GET /demandas. */
  function montarParametros() {
    var parametros = new URLSearchParams();
    if (campoBusca.value.trim()) parametros.set('q', campoBusca.value.trim());
    if (campoStatus.value) parametros.set('status', campoStatus.value);
    if (campoPrioridade.value) parametros.set('prioridade', campoPrioridade.value);
    if (campoTipo.value) parametros.set('tipo', campoTipo.value);
    if (campoProjeto.value) parametros.set('projetoId', campoProjeto.value);
    if (campoResponsavel.value) parametros.set('responsavelId', campoResponsavel.value);

    var partesOrdenacao = campoOrdenar.value.split(':');
    parametros.set('ordenarPor', partesOrdenacao[0]);
    parametros.set('ordem', partesOrdenacao[1]);

    // Sem paginador nesta etapa: pede uma página grande o bastante para o
    // conjunto de dados do projeto caber inteiro numa tela só.
    parametros.set('tamanhoPagina', '100');

    return parametros;
  }

  /** Marca no cabeçalho da tabela qual coluna está ordenando agora. */
  function atualizarSetaDeOrdenacao() {
    var partes = campoOrdenar.value.split(':');
    cabecalhosOrdenaveis.forEach(function (cabecalho) {
      if (cabecalho.dataset.ordenar === partes[0]) {
        cabecalho.setAttribute('aria-sort', partes[1] === 'asc' ? 'ascending' : 'descending');
      } else {
        cabecalho.setAttribute('aria-sort', 'none');
      }
    });
  }

  /**
   * Preenche a tabela com as demandas devolvidas e atualiza o contador; sem
   * resultados, mostra o aviso de lista vazia.
   */
  function desenharResultado(resposta) {
    corpoTabela.textContent = '';
    resposta.itens.forEach(function (demanda) {
      corpoTabela.appendChild(criarLinha(demanda));
    });

    var semResultado = resposta.itens.length === 0;
    tabela.hidden = semResultado;
    tabelaVazia.hidden = !semResultado;

    var numero = document.createElement('strong');
    numero.textContent = resposta.total;
    contagem.textContent = '';
    contagem.append(
      numero,
      resposta.total === 1 ? ' demanda encontrada' : ' demandas encontradas',
    );
  }

  /**
   * Envia os filtros, a busca e a ordenação escolhidos para GET /demandas e redesenha
   * a tabela.
   */
  function buscarDemandas() {
    areaErro.hidden = true;
    atualizarSetaDeOrdenacao();

    api
      .get('/demandas?' + montarParametros().toString())
      .then(desenharResultado)
      .catch(function (erro) {
        // Sessão expirada (401) já foi tratada por api.js, que redireciona
        // sozinho para o login - aqui só sobra mostrar falhas reais da API.
        mostrarErro(erro.message);
      });
  }

  /** Acrescenta uma <option> por item { id, nome }, depois das opções fixas do HTML. */
  function preencherSelecao(selecao, itens) {
    itens.forEach(function (item) {
      var opcao = document.createElement('option');
      opcao.value = item.id;
      opcao.textContent = item.nome;
      selecao.appendChild(opcao);
    });
  }

  /** Junta os membros de vários projetos sem repetir quem está em mais de um. */
  function unirMembros(listasDeMembros) {
    var porId = {};
    listasDeMembros.forEach(function (membros) {
      membros.forEach(function (membro) {
        porId[membro.id] = membro;
      });
    });
    return Object.keys(porId)
      .map(function (id) {
        return porId[id];
      })
      .sort(function (a, b) {
        return a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }

  /**
   * Preenche os seletores de Projeto e de Responsável. O de Responsável reúne
   * os membros dos projetos que o usuário enxerga: GET /usuarios é exclusivo
   * do Administrador, e com ele o Líder e o Membro ficariam sem esse filtro.
   */
  function carregarFiltrosDeProjetoEResponsavel() {
    return api.get('/projetos').then(function (projetos) {
      preencherSelecao(campoProjeto, projetos);

      var consultas = projetos.map(function (projeto) {
        return api.get('/projetos/' + projeto.id + '/membros');
      });
      return Promise.all(consultas).then(function (listasDeMembros) {
        preencherSelecao(campoResponsavel, unirMembros(listasDeMembros));
      });
    });
  }

  /** Pré-preenche os filtros a partir da query string da própria URL da tela
   *  (ex.: um link "demandas.html?status=ABERTA" vindo do Dashboard). */
  function aplicarFiltrosDaUrl() {
    var parametros = new URLSearchParams(window.location.search);
    if (parametros.has('status')) campoStatus.value = parametros.get('status');
    if (parametros.has('prioridade')) campoPrioridade.value = parametros.get('prioridade');
  }

  document.addEventListener('DOMContentLoaded', function () {
    aplicarFiltrosDaUrl();
    carregarFiltrosDeProjetoEResponsavel().catch(function (erro) {
      mostrarErro(erro.message);
    });
    buscarDemandas();

    formulario.addEventListener('submit', function (evento) {
      evento.preventDefault();
      buscarDemandas();
    });

    // O reset nativo do type="reset" só limpa os campos; o setTimeout garante
    // que a busca roda depois que o navegador já aplicou essa limpeza.
    formulario.addEventListener('reset', function () {
      window.setTimeout(buscarDemandas, 0);
    });

    cabecalhosOrdenaveis.forEach(function (cabecalho) {
      cabecalho.addEventListener('click', function () {
        var campo = cabecalho.dataset.ordenar;
        var partesAtuais = campoOrdenar.value.split(':');
        var mesmoCampo = partesAtuais[0] === campo;
        var novaOrdem = mesmoCampo && partesAtuais[1] === 'asc' ? 'desc' : 'asc';
        campoOrdenar.value = campo + ':' + novaOrdem;
        buscarDemandas();
      });
      // Cabeçalho tem role="button"/tabindex, então também precisa responder
      // ao teclado (Enter e Espaço), não só ao clique do mouse.
      cabecalho.addEventListener('keydown', function (evento) {
        if (evento.key === 'Enter' || evento.key === ' ') {
          evento.preventDefault();
          cabecalho.click();
        }
      });
    });
  });
})();
