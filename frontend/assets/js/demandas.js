/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demandas.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Liga a tela de Listagem de Demandas a GET /demandas de verdade
 *            (issue #16, escopo 2.2.9 e 2.3) - filtros, busca textual,
 *            ordenação nas colunas e nos seletores. Os seletores de Projeto e
 *            Responsável são preenchidos a partir de GET /projetos e
 *            GET /usuarios, já recortados pelo perfil de quem está logado.
 */

(function () {
  'use strict';

  var ROTULOS_TIPO = { TAREFA: 'Tarefa', DEFEITO: 'Defeito', MELHORIA: 'Melhoria', DOCUMENTACAO: 'Documentação' };
  var ROTULOS_PRIORIDADE = { CRITICA: 'Crítica', ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
  var ROTULOS_STATUS = {
    ABERTA: 'Aberta', EM_ANDAMENTO: 'Em andamento', EM_REVISAO: 'Em revisão',
    CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada',
  };
  var CLASSE_PRIORIDADE = { CRITICA: 'critica', ALTA: 'alta', MEDIA: 'media', BAIXA: 'baixa' };
  var CLASSE_STATUS = {
    ABERTA: 'aberta', EM_ANDAMENTO: 'andamento', EM_REVISAO: 'revisao',
    CONCLUIDA: 'concluida', CANCELADA: 'cancelada',
  };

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

  function mostrarErro(mensagem) {
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  function limparErro() {
    areaErro.hidden = true;
  }

  /** 'AAAA-MM-DD' ou 'AAAA-MM-DD HH:MM:SS' -> 'DD/MM/AAAA'. */
  function formatarData(data) {
    var partes = data.slice(0, 10).split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  function criarBadge(texto, classeModificadora) {
    var badge = document.createElement('span');
    badge.className = 'badge badge--' + classeModificadora;
    badge.textContent = texto;
    return badge;
  }

  /** Monta a linha <tr> de uma demanda, na ordem de colunas do <thead>. */
  function criarLinha(demanda) {
    var linha = document.createElement('tr');

    var celulaTitulo = document.createElement('td');
    var link = document.createElement('a');
    link.href = 'demanda-detalhes.html?id=' + demanda.id;
    link.textContent = demanda.titulo;
    celulaTitulo.appendChild(link);

    var celulaTipo = document.createElement('td');
    celulaTipo.appendChild(criarBadge(ROTULOS_TIPO[demanda.tipo], 'tipo'));

    var celulaPrioridade = document.createElement('td');
    celulaPrioridade.appendChild(criarBadge(ROTULOS_PRIORIDADE[demanda.prioridade], CLASSE_PRIORIDADE[demanda.prioridade]));

    var celulaStatus = document.createElement('td');
    celulaStatus.appendChild(criarBadge(ROTULOS_STATUS[demanda.status], CLASSE_STATUS[demanda.status]));

    var celulaProjeto = document.createElement('td');
    celulaProjeto.textContent = demanda.projetoNome;

    var celulaResponsavel = document.createElement('td');
    if (demanda.responsavelNome) {
      celulaResponsavel.textContent = demanda.responsavelNome;
    } else {
      celulaResponsavel.textContent = 'Não atribuído';
      celulaResponsavel.className = 'texto-suave';
    }

    var celulaCriacao = document.createElement('td');
    var tempoCriacao = document.createElement('time');
    tempoCriacao.dateTime = demanda.criadoEm.slice(0, 10);
    tempoCriacao.textContent = formatarData(demanda.criadoEm);
    celulaCriacao.appendChild(tempoCriacao);

    var celulaPrazo = document.createElement('td');
    if (demanda.prazoFinalizacao) {
      var tempoPrazo = document.createElement('time');
      tempoPrazo.dateTime = demanda.prazoFinalizacao;
      tempoPrazo.textContent = formatarData(demanda.prazoFinalizacao);
      celulaPrazo.appendChild(tempoPrazo);
    } else {
      celulaPrazo.textContent = 'Sem prazo';
      celulaPrazo.className = 'texto-suave';
    }

    [celulaTitulo, celulaTipo, celulaPrioridade, celulaStatus, celulaProjeto, celulaResponsavel, celulaCriacao, celulaPrazo]
      .forEach(function (celula) { linha.appendChild(celula); });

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

  function buscarDemandas() {
    limparErro();
    var parametros = montarParametros();
    atualizarSetaDeOrdenacao();

    api
      .get('/demandas?' + parametros.toString())
      .then(function (resposta) {
        corpoTabela.innerHTML = '';
        resposta.itens.forEach(function (demanda) {
          corpoTabela.appendChild(criarLinha(demanda));
        });

        var semResultado = resposta.itens.length === 0;
        tabela.closest('.tabela-envolucro').querySelector('table').hidden = semResultado;
        tabelaVazia.hidden = !semResultado;

        contagem.innerHTML = '<strong>' + resposta.total + '</strong> ' +
          (resposta.total === 1 ? 'demanda encontrada' : 'demandas encontradas');
      })
      .catch(function (erro) {
        // Sessão expirada (401) já foi tratada por api.js, que redireciona
        // sozinho para o login - aqui só sobra mostrar falhas reais da API.
        mostrarErro(erro.message);
      });
  }

  /** Preenche <option> a partir de uma lista { id, nome }, mantendo a 1ª opção fixa. */
  function preencherSelecao(selecao, itens, rotular) {
    itens.forEach(function (item) {
      var opcao = document.createElement('option');
      opcao.value = item.id;
      opcao.textContent = rotular(item);
      selecao.appendChild(opcao);
    });
  }

  function carregarFiltrosDeProjetoEResponsavel() {
    api.get('/projetos').then(function (projetos) {
      preencherSelecao(campoProjeto, projetos, function (p) { return p.nome; });
    });

    // GET /usuarios é exclusivo do Administrador (docs/API.md) - para Líder e
    // Membro a chamada volta 403, e o seletor de responsável fica só com
    // "Todos" e "Não atribuído", que continuam funcionando normalmente.
    api.get('/usuarios').then(function (usuarios) {
      preencherSelecao(campoResponsavel, usuarios, function (u) { return u.nome; });
    }).catch(function () { /* 403 esperado para Líder/Membro - nada a fazer */ });
  }

  /** Pré-preenche os filtros a partir da query string da própria URL da tela
   *  (ex.: um link "demandas.html?status=ABERTA" vindo do Dashboard). */
  function aplicarFiltrosDaUrl() {
    var parametros = new URLSearchParams(window.location.search);
    if (parametros.has('status')) campoStatus.value = parametros.get('status');
    if (parametros.has('prioridade')) campoPrioridade.value = parametros.get('prioridade');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var usuario = usuarioAtual();
    document.getElementById('usuario-nome').textContent = usuario ? usuario.nome : '';
    document.getElementById('sair').addEventListener('click', function (evento) {
      evento.preventDefault();
      encerrarSessao();
    });

    aplicarFiltrosDaUrl();
    carregarFiltrosDeProjetoEResponsavel();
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
