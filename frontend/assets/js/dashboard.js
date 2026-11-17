/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/dashboard.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Busca e desenha os indicadores da tela inicial a partir de
 *            GET /dashboard/resumo (issue #16, escopo 2.4). O recorte por
 *            perfil (Administrador vê tudo; Líder/Membro só os projetos
 *            vinculados) é decidido pelo backend - esta tela só desenha o que
 *            a API devolver.
 */

(function () {
  'use strict';

  var ROTULOS_PRIORIDADE = { CRITICA: 'Crítica', ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
  var ROTULOS_TIPO = { TAREFA: 'Tarefa', DEFEITO: 'Defeito', MELHORIA: 'Melhoria', DOCUMENTACAO: 'Documentação' };

  /** Dias entre hoje e o prazo (formato 'AAAA-MM-DD'). Negativo = prazo vencido. */
  function diasAteOPrazo(prazo) {
    var hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    var partes = prazo.split('-');
    var data = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
    return Math.round((data - hoje) / 86400000);
  }

  function formatarData(prazo) {
    var p = prazo.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  /** Texto curto do prazo: "vencida", "hoje", "amanhã" ou "em N dias". */
  function rotuloPrazo(dias) {
    if (dias < 0) return 'vencida';
    if (dias === 0) return 'hoje';
    if (dias === 1) return 'amanhã';
    return 'em ' + dias + ' dias';
  }

  /** Desenha um conjunto de barras proporcionais dentro do container. */
  function renderBarras(container, contagens, rotulos, classePorChave) {
    var total = Object.keys(contagens).reduce(function (soma, chave) {
      return soma + contagens[chave];
    }, 0);

    container.innerHTML = '';

    Object.keys(rotulos).forEach(function (chave) {
      var quantidade = contagens[chave] || 0;
      var percentual = total ? Math.round((quantidade / total) * 100) : 0;

      var linha = document.createElement('div');
      linha.className = 'barra';

      var rotulo = document.createElement('span');
      rotulo.className = 'barra__rotulo';
      rotulo.textContent = rotulos[chave];

      var trilho = document.createElement('div');
      trilho.className = 'barra__trilho';
      trilho.setAttribute('aria-hidden', 'true'); // decorativo; o número ao lado já é lido

      var preenchimento = document.createElement('div');
      preenchimento.className = 'barra__preenchimento' +
        (classePorChave ? ' barra__preenchimento--' + classePorChave[chave] : '');
      preenchimento.style.width = percentual + '%';
      trilho.appendChild(preenchimento);

      var valor = document.createElement('span');
      valor.className = 'barra__valor';
      valor.textContent = quantidade;

      linha.appendChild(rotulo);
      linha.appendChild(trilho);
      linha.appendChild(valor);
      container.appendChild(linha);
    });
  }

  /**
   * Monta uma linha clicável da lista de demandas. `prazoTexto`/`prazoClasse`
   * mudam conforme o painel: o de críticas mostra a data, o de prazos mostra
   * quanto tempo falta.
   */
  function criarItemLista(demanda, prazoTexto, prazoClasse) {
    var item = document.createElement('a');
    item.className = 'lista-demandas__item';
    item.href = 'demanda-detalhes.html?id=' + demanda.id;

    var linha = document.createElement('div');
    linha.className = 'lista-demandas__linha';

    var titulo = document.createElement('span');
    titulo.className = 'lista-demandas__titulo';
    titulo.textContent = demanda.titulo;

    var prazo = document.createElement('span');
    prazo.className = 'lista-demandas__prazo' + (prazoClasse ? ' ' + prazoClasse : '');
    prazo.textContent = prazoTexto;

    linha.appendChild(titulo);
    linha.appendChild(prazo);

    var meta = document.createElement('p');
    meta.className = 'lista-demandas__meta';
    meta.textContent = demanda.projetoNome + ' · ' + (demanda.responsavelNome || 'sem responsável');

    item.appendChild(linha);
    item.appendChild(meta);
    return item;
  }

  /** Preenche um painel, ou mostra a mensagem de vazio se não houver itens. */
  function renderPainel(container, demandas, mensagemVazio, montarItem) {
    container.innerHTML = '';

    if (demandas.length === 0) {
      var vazio = document.createElement('p');
      vazio.className = 'painel__vazio';
      vazio.textContent = mensagemVazio;
      container.appendChild(vazio);
      return;
    }

    demandas.forEach(function (demanda) {
      container.appendChild(montarItem(demanda));
    });
  }

  function desenharResumo(resumo) {
    document.getElementById('total').textContent = resumo.total;
    document.getElementById('qtd-aberta').textContent = resumo.porStatus.ABERTA || 0;
    document.getElementById('qtd-andamento').textContent = resumo.porStatus.EM_ANDAMENTO || 0;
    document.getElementById('qtd-revisao').textContent = resumo.porStatus.EM_REVISAO || 0;
    document.getElementById('qtd-concluida').textContent = resumo.porStatus.CONCLUIDA || 0;
    document.getElementById('qtd-cancelada').textContent = resumo.porStatus.CANCELADA || 0;

    renderBarras(
      document.getElementById('barras-prioridade'),
      resumo.porPrioridade,
      ROTULOS_PRIORIDADE,
      { CRITICA: 'critica', ALTA: 'alta', MEDIA: 'media', BAIXA: 'baixa' },
    );
    renderBarras(document.getElementById('barras-tipo'), resumo.porTipo, ROTULOS_TIPO, null);

    document.getElementById('contador-criticas').textContent = resumo.criticasEmAberto.length;
    renderPainel(
      document.getElementById('lista-criticas'),
      resumo.criticasEmAberto,
      'Nenhuma demanda crítica em aberto.',
      function (demanda) {
        return criarItemLista(demanda, demanda.prazoFinalizacao ? formatarData(demanda.prazoFinalizacao) : 'sem prazo', null);
      },
    );

    renderPainel(
      document.getElementById('lista-proximas'),
      resumo.proximasDoPrazo,
      'Nenhuma demanda vencendo nos próximos 7 dias.',
      function (demanda) {
        var dias = diasAteOPrazo(demanda.prazoFinalizacao);
        var classe = dias <= 3 ? 'lista-demandas__prazo--urgente' : 'lista-demandas__prazo--atencao';
        return criarItemLista(demanda, rotuloPrazo(dias), classe);
      },
    );
  }

  function mostrarErro(mensagem) {
    var areaErro = document.getElementById('erro');
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

    document.addEventListener('DOMContentLoaded', function () {
    var usuario = usuarioAtual();

    // Se não tem usuário logado, volta para a tela de login
    if (!usuario) {
      window.location.href = 'index.html';
      return;
    }

    document.getElementById('usuario-nome').textContent = usuario.nome;

    document.getElementById('sair').addEventListener('click', function (evento) {
      evento.preventDefault();
      encerrarSessao();
    });

    api
      .get('/dashboard/resumo')
      .then(desenharResumo)
      .catch(function (erro) {
        // Sessão expirada (401) já foi tratada por api.js, que redireciona
        // sozinho para o login - aqui só sobra mostrar falhas reais da API.
        mostrarErro(erro.message);
      });
  });
})();

  
 
