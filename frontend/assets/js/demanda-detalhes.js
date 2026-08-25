/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demanda-detalhes.js
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Comportamento da tela de Detalhes da Demanda.
 *
 *            A Reunião 2 (item 9) não exige integração com backend, então os
 *            dados são fixos e as alterações acontecem só na memória do
 *            navegador. Mesmo assim, as transições de status obedecem às mesmas
 *            regras de backend/src/domain/transicoes.ts - a tela nunca oferece
 *            um botão para uma transição que o escopo (2.2.4) proíbe.
 *
 *            Quando a API existir, basta trocar as funções de alteração por
 *            chamadas a api.patch('/demandas/:id/status', ...) - ver
 *            docs/API.md e o card de integração no GitHub Projects.
 */

(function () {
  'use strict';

  /* ------------------------------------------------------------------
   * Regras de domínio (espelham backend/src/domain/transicoes.ts)
   * ------------------------------------------------------------------ */

  /** Fluxo principal da demanda, na ordem em que ela avança. */
  var FLUXO = ['ABERTA', 'EM_ANDAMENTO', 'EM_REVISAO', 'CONCLUIDA'];

  /** Rótulos e classe de badge de cada status (escopo 2.2.3). */
  var STATUS = {
    ABERTA:       { rotulo: 'Aberta',       badge: 'badge--aberta' },
    EM_ANDAMENTO: { rotulo: 'Em andamento', badge: 'badge--andamento' },
    EM_REVISAO:   { rotulo: 'Em revisão',   badge: 'badge--revisao' },
    CONCLUIDA:    { rotulo: 'Concluída',    badge: 'badge--concluida' },
    CANCELADA:    { rotulo: 'Cancelada',    badge: 'badge--cancelada' }
  };

  /**
   * Estado atual da tela. `usuario` representa quem estaria logado - é o nome
   * que aparece nos registros de histórico gerados aqui.
   */
  var estado = {
    status: 'EM_ANDAMENTO',
    usuario: 'Ana Administradora'
  };

  /** Estados terminais: não avançam nem podem ser cancelados. */
  function ehTerminal(status) {
    return status === 'CONCLUIDA' || status === 'CANCELADA';
  }

  /** Próximo status do fluxo, ou null se não houver. */
  function proximoStatus(status) {
    var i = FLUXO.indexOf(status);
    return i >= 0 && i < FLUXO.length - 1 ? FLUXO[i + 1] : null;
  }

  /* ------------------------------------------------------------------
   * Elementos da tela
   * ------------------------------------------------------------------ */
  var badgeStatus       = document.getElementById('badge-status');
  var ciclo             = document.getElementById('ciclo');
  var btnAvancar        = document.getElementById('btn-avancar');
  var btnDevolver       = document.getElementById('btn-devolver');
  var btnCancelar       = document.getElementById('btn-cancelar');
  var listaComentarios  = document.getElementById('lista-comentarios');
  var contadorComent    = document.getElementById('contador-comentarios');
  var formComentario    = document.getElementById('form-comentario');
  var campoComentario   = document.getElementById('novo-comentario');
  var listaHistorico    = document.getElementById('lista-historico');
  var ultimaAtualizacao = document.getElementById('ultima-atualizacao');

  /* ------------------------------------------------------------------
   * Formatação de datas
   * ------------------------------------------------------------------ */
  function doisDigitos(n) {
    return String(n).padStart(2, '0');
  }

  function dataCurta(d) {
    return doisDigitos(d.getDate()) + '/' + doisDigitos(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  /** Formato usado em comentários e histórico: "25/08/2026 às 14:07". */
  function dataHora(d) {
    return dataCurta(d) + ' às ' + doisDigitos(d.getHours()) + ':' + doisDigitos(d.getMinutes());
  }

  /* ------------------------------------------------------------------
   * Renderização
   * ------------------------------------------------------------------ */

  /** Atualiza o badge de status no topo da tela. */
  function renderBadge() {
    var s = STATUS[estado.status];
    badgeStatus.className = 'badge ' + s.badge;
    badgeStatus.textContent = s.rotulo;
  }

  /**
   * Redesenha o painel de ciclo de vida: etapas anteriores marcadas como
   * percorridas, a atual em destaque. Demanda cancelada apaga o fluxo inteiro e
   * acrescenta "Cancelada" ao final.
   */
  function renderCiclo() {
    var cancelada = estado.status === 'CANCELADA';
    var indiceAtual = FLUXO.indexOf(estado.status);

    ciclo.className = cancelada ? 'ciclo ciclo--cancelado' : 'ciclo';
    ciclo.innerHTML = '';

    FLUXO.forEach(function (chave, i) {
      var classe = 'ciclo__etapa';
      if (!cancelada && i < indiceAtual) classe += ' ciclo__etapa--concluida';
      if (!cancelada && i === indiceAtual) classe += ' ciclo__etapa--atual';
      ciclo.appendChild(criarEtapa(classe, STATUS[chave].rotulo));
    });

    if (cancelada) {
      ciclo.appendChild(criarEtapa('ciclo__etapa ciclo__etapa--cancelada', 'Cancelada'));
    }
  }

  function criarEtapa(classe, rotulo) {
    var li = document.createElement('li');
    li.className = classe;
    var marca = document.createElement('span');
    marca.className = 'ciclo__marca';
    marca.setAttribute('aria-hidden', 'true');
    li.appendChild(marca);
    li.appendChild(document.createTextNode(rotulo));
    return li;
  }

  /**
   * Mostra apenas as ações que o escopo permite a partir do status atual.
   * Esconder o botão é melhor do que deixá-lo clicável e recusar depois: a tela
   * não promete o que o sistema não faz.
   */
  function renderAcoes() {
    var proximo = proximoStatus(estado.status);
    var terminal = ehTerminal(estado.status);

    // Avançar no fluxo: some quando não há próximo status.
    btnAvancar.hidden = terminal || !proximo;
    if (proximo) btnAvancar.textContent = 'Mover para ' + STATUS[proximo].rotulo;

    // Devolver: só de Em revisão para Em andamento (escopo 2.2.4).
    btnDevolver.hidden = estado.status !== 'EM_REVISAO';

    // Cancelar: a qualquer momento, desde que não esteja concluída nem cancelada.
    btnCancelar.hidden = terminal;
  }

  function render() {
    renderBadge();
    renderCiclo();
    renderAcoes();
  }

  /* ------------------------------------------------------------------
   * Ações
   * ------------------------------------------------------------------ */

  /**
   * Acrescenta um registro ao topo do histórico e atualiza a data da última
   * alteração. No sistema final quem grava isso é a API, na mesma transação da
   * alteração (escopo 2.2.7) - aqui a tela apenas simula o efeito.
   */
  function registrarHistorico(descricao) {
    var agora = new Date();

    var item = document.createElement('li');
    item.className = 'linha-tempo__item';

    var cabecalho = document.createElement('div');
    cabecalho.className = 'linha-tempo__cabecalho';

    var autor = document.createElement('span');
    autor.className = 'linha-tempo__autor';
    autor.textContent = estado.usuario;

    var quando = document.createElement('span');
    quando.textContent = dataHora(agora);

    cabecalho.appendChild(autor);
    cabecalho.appendChild(quando);

    var texto = document.createElement('p');
    texto.className = 'texto-sm';
    texto.textContent = descricao;

    item.appendChild(cabecalho);
    item.appendChild(texto);
    listaHistorico.insertBefore(item, listaHistorico.firstChild);

    ultimaAtualizacao.textContent = dataCurta(agora);
  }

  /** Executa uma mudança de status e registra a alteração no histórico. */
  function alterarStatus(novoStatus) {
    var anterior = STATUS[estado.status].rotulo;
    estado.status = novoStatus;
    registrarHistorico(
      'Alterou o status de ' + anterior + ' para ' + STATUS[novoStatus].rotulo + '.'
    );
    render();
  }

  btnAvancar.addEventListener('click', function () {
    var proximo = proximoStatus(estado.status);
    if (proximo) alterarStatus(proximo);
  });

  btnDevolver.addEventListener('click', function () {
    if (estado.status === 'EM_REVISAO') alterarStatus('EM_ANDAMENTO');
  });

  btnCancelar.addEventListener('click', function () {
    if (ehTerminal(estado.status)) return;
    // Cancelar não tem volta - o escopo trata estados terminais como definitivos.
    if (window.confirm('Cancelar esta demanda? A ação não pode ser desfeita.')) {
      alterarStatus('CANCELADA');
    }
  });

  /* ---------------- Comentários (escopo 2.2.6) ---------------- */
  formComentario.addEventListener('submit', function (evento) {
    evento.preventDefault();

    var texto = campoComentario.value.trim();
    if (!texto) return;

    var item = document.createElement('li');
    item.className = 'linha-tempo__item';

    var cabecalho = document.createElement('div');
    cabecalho.className = 'linha-tempo__cabecalho';

    var autor = document.createElement('span');
    autor.className = 'linha-tempo__autor';
    autor.textContent = estado.usuario;

    var quando = document.createElement('span');
    quando.textContent = dataHora(new Date());

    cabecalho.appendChild(autor);
    cabecalho.appendChild(quando);

    var paragrafo = document.createElement('p');
    // textContent, e não innerHTML: o texto vem do usuário e não pode virar HTML.
    paragrafo.textContent = texto;

    item.appendChild(cabecalho);
    item.appendChild(paragrafo);
    listaComentarios.appendChild(item);

    contadorComent.textContent = '(' + listaComentarios.children.length + ')';
    campoComentario.value = '';
    campoComentario.focus();
  });

  render();
})();
