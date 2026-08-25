/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/dashboard.js
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Calcula e desenha os indicadores da tela inicial (escopo 2.4).
 *
 *            Os dados abaixo são uma cópia fiel de database/seed.sql: as mesmas
 *            12 demandas, com os mesmos projetos, tipos, prioridades, status,
 *            responsáveis e prazos. Isso mantém o Dashboard, a Listagem e o banco
 *            contando a mesma história - se o seed mudar, esta lista muda junto.
 *
 *            A Reunião 2 (item 9) não exige integração com backend. Quando a API
 *            existir, todo este arquivo se resume a consumir
 *            GET /api/dashboard/resumo, que devolve exatamente estes números já
 *            recortados pelo perfil do usuário (ver docs/API.md).
 */

(function () {
  'use strict';

  /* ------------------------------------------------------------------
   * Dados (espelham database/seed.sql)
   * ------------------------------------------------------------------ */
  var DEMANDAS = [
    { titulo: 'Corrigir erro ao exportar histórico em PDF',     projeto: 'Portal do Aluno',      tipo: 'DEFEITO',      prioridade: 'CRITICA', status: 'ABERTA',       responsavel: 'Diego Membro', prazo: '2026-09-04' },
    { titulo: 'Implementar filtro por semestre na tela de notas', projeto: 'Portal do Aluno',    tipo: 'TAREFA',       prioridade: 'ALTA',    status: 'EM_ANDAMENTO', responsavel: 'Diego Membro', prazo: '2026-09-10' },
    { titulo: 'Melhorar contraste das cores do painel',         projeto: 'Portal do Aluno',      tipo: 'MELHORIA',     prioridade: 'MEDIA',   status: 'EM_REVISAO',   responsavel: 'Diego Membro', prazo: '2026-09-18' },
    { titulo: 'Documentar rotas da API de matrícula',           projeto: 'Portal do Aluno',      tipo: 'DOCUMENTACAO', prioridade: 'BAIXA',   status: 'CONCLUIDA',    responsavel: 'Bruno Líder',  prazo: '2026-08-21' },
    { titulo: 'Remover tela de avisos legada',                  projeto: 'Portal do Aluno',      tipo: 'TAREFA',       prioridade: 'BAIXA',   status: 'CANCELADA',    responsavel: null,           prazo: null },
    { titulo: 'Sessão expira antes do tempo configurado',       projeto: 'Portal do Aluno',      tipo: 'DEFEITO',      prioridade: 'ALTA',    status: 'ABERTA',       responsavel: null,           prazo: '2026-08-31' },
    { titulo: 'Sincronizar pedidos em modo offline',            projeto: 'Aplicativo de Vendas', tipo: 'TAREFA',       prioridade: 'CRITICA', status: 'EM_ANDAMENTO', responsavel: 'Elisa Membro', prazo: '2026-09-15' },
    { titulo: 'Cálculo de comissão ignora desconto aplicado',   projeto: 'Aplicativo de Vendas', tipo: 'DEFEITO',      prioridade: 'CRITICA', status: 'EM_REVISAO',   responsavel: 'Elisa Membro', prazo: '2026-08-28' },
    { titulo: 'Adicionar leitura de código de barras',          projeto: 'Aplicativo de Vendas', tipo: 'MELHORIA',     prioridade: 'MEDIA',   status: 'ABERTA',       responsavel: null,           prazo: '2026-10-09' },
    { titulo: 'Reduzir tempo de abertura do catálogo',          projeto: 'Aplicativo de Vendas', tipo: 'MELHORIA',     prioridade: 'ALTA',    status: 'EM_ANDAMENTO', responsavel: 'Elisa Membro', prazo: '2026-09-25' },
    { titulo: 'Escrever manual de uso para a equipe comercial', projeto: 'Aplicativo de Vendas', tipo: 'DOCUMENTACAO', prioridade: 'BAIXA',   status: 'CONCLUIDA',    responsavel: 'Carla Líder',  prazo: '2026-08-14' },
    { titulo: 'Validar CNPJ do cliente no cadastro do pedido',  projeto: 'Aplicativo de Vendas', tipo: 'TAREFA',       prioridade: 'MEDIA',   status: 'ABERTA',       responsavel: 'Elisa Membro', prazo: '2026-09-30' }
  ];

  /** Quantos dias à frente uma demanda entra no bloco "próximas do prazo". */
  var JANELA_PRAZO_DIAS = 7;

  var ROTULOS_PRIORIDADE = { CRITICA: 'Crítica', ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
  var ROTULOS_TIPO = { TAREFA: 'Tarefa', DEFEITO: 'Defeito', MELHORIA: 'Melhoria', DOCUMENTACAO: 'Documentação' };

  /* ------------------------------------------------------------------
   * Regras
   * ------------------------------------------------------------------ */

  /**
   * Uma demanda "em aberto" é a que ainda exige trabalho. Concluída e Cancelada
   * ficam de fora dos blocos de urgência: demanda cancelada não é problema de
   * ninguém, por mais crítica que fosse.
   */
  function estaEmAberto(demanda) {
    return demanda.status !== 'CONCLUIDA' && demanda.status !== 'CANCELADA';
  }

  /** Dias entre hoje e o prazo. Negativo significa prazo vencido. */
  function diasAteOPrazo(prazo) {
    if (!prazo) return null;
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

  /* ------------------------------------------------------------------
   * Desenho da tela
   * ------------------------------------------------------------------ */

  /** Desenha um conjunto de barras proporcionais dentro do container. */
  function renderBarras(container, contagens, rotulos, classePorChave) {
    var total = Object.keys(contagens).reduce(function (soma, chave) {
      return soma + contagens[chave];
    }, 0);

    container.innerHTML = '';

    Object.keys(rotulos).forEach(function (chave) {
      var quantidade = contagens[chave] || 0;
      // Sem demanda alguma, a barra fica zerada em vez de dividir por zero.
      var percentual = total ? Math.round((quantidade / total) * 100) : 0;

      var linha = document.createElement('div');
      linha.className = 'barra';

      var rotulo = document.createElement('span');
      rotulo.className = 'barra__rotulo';
      rotulo.textContent = rotulos[chave];

      var trilho = document.createElement('div');
      trilho.className = 'barra__trilho';
      // A barra é decorativa: quem lê por leitor de tela recebe o número ao lado.
      trilho.setAttribute('aria-hidden', 'true');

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
   * Monta uma linha clicável da lista de demandas.
   * `prazoTexto` e `prazoClasse` mudam conforme o painel: o de críticas mostra a
   * data, o de prazos mostra quanto tempo falta.
   */
  function criarItemLista(demanda, prazoTexto, prazoClasse) {
    var item = document.createElement('a');
    item.className = 'lista-demandas__item';
    item.href = 'demanda-detalhes.html';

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
    // Demanda sem responsável é comum no início (escopo 2.2.5) e precisa aparecer
    // como tal, e não como um espaço em branco.
    meta.textContent = demanda.projeto + ' · ' + (demanda.responsavel || 'sem responsável');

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

  /* ------------------------------------------------------------------
   * Cálculo dos indicadores
   * ------------------------------------------------------------------ */
  function atualizar(projetoSelecionado) {
    var demandas = projetoSelecionado
      ? DEMANDAS.filter(function (d) { return d.projeto === projetoSelecionado; })
      : DEMANDAS;

    function contarPor(campo) {
      return demandas.reduce(function (acumulado, d) {
        acumulado[d[campo]] = (acumulado[d[campo]] || 0) + 1;
        return acumulado;
      }, {});
    }

    /* --- Total e quantidade por status --- */
    var porStatus = contarPor('status');
    document.getElementById('total').textContent          = demandas.length;
    document.getElementById('qtd-aberta').textContent     = porStatus.ABERTA || 0;
    document.getElementById('qtd-andamento').textContent  = porStatus.EM_ANDAMENTO || 0;
    document.getElementById('qtd-revisao').textContent    = porStatus.EM_REVISAO || 0;
    document.getElementById('qtd-concluida').textContent  = porStatus.CONCLUIDA || 0;
    document.getElementById('qtd-cancelada').textContent  = porStatus.CANCELADA || 0;

    /* --- Quantidade por prioridade e por tipo --- */
    renderBarras(
      document.getElementById('barras-prioridade'),
      contarPor('prioridade'),
      ROTULOS_PRIORIDADE,
      { CRITICA: 'critica', ALTA: 'alta', MEDIA: 'media', BAIXA: 'baixa' }
    );
    renderBarras(document.getElementById('barras-tipo'), contarPor('tipo'), ROTULOS_TIPO, null);

    /* --- Demandas críticas em aberto --- */
    var criticas = demandas
      .filter(function (d) {
        return d.prioridade === 'CRITICA' && estaEmAberto(d);
      })
      // Mais urgente primeiro. Demanda sem prazo definido vai para o fim: não dá
      // para dizer que é urgente uma demanda que ninguém datou.
      .sort(function (a, b) {
        if (!a.prazo) return 1;
        if (!b.prazo) return -1;
        return diasAteOPrazo(a.prazo) - diasAteOPrazo(b.prazo);
      });
    document.getElementById('contador-criticas').textContent = criticas.length;
    renderPainel(
      document.getElementById('lista-criticas'),
      criticas,
      'Nenhuma demanda crítica em aberto.',
      function (d) {
        return criarItemLista(d, d.prazo ? formatarData(d.prazo) : 'sem prazo', null);
      }
    );

    /* --- Demandas próximas do prazo ---
       Inclui as já vencidas: uma demanda atrasada é mais urgente que uma que
       vence em cinco dias, e some da tela se o filtro for só "daqui em diante". */
    var proximas = demandas
      .filter(function (d) {
        if (!estaEmAberto(d) || !d.prazo) return false;
        return diasAteOPrazo(d.prazo) <= JANELA_PRAZO_DIAS;
      })
      .sort(function (a, b) {
        return diasAteOPrazo(a.prazo) - diasAteOPrazo(b.prazo);
      });

    renderPainel(
      document.getElementById('lista-proximas'),
      proximas,
      'Nenhuma demanda vencendo nos próximos ' + JANELA_PRAZO_DIAS + ' dias.',
      function (d) {
        var dias = diasAteOPrazo(d.prazo);
        var classe = dias <= 3 ? 'lista-demandas__prazo--urgente' : 'lista-demandas__prazo--atencao';
        return criarItemLista(d, rotuloPrazo(dias), classe);
      }
    );
  }

  var filtro = document.getElementById('filtro-projeto');
  filtro.addEventListener('change', function () {
    atualizar(filtro.value);
  });

  atualizar('');
})();
