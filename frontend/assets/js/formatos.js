/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/formatos.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Como os valores que a API devolve são mostrados ao usuário: o
 *            rótulo de cada status, prioridade e tipo (escopo 2.2.1 a 2.2.3),
 *            o badge do padrão visual correspondente e o formato das datas.
 *            Fica num arquivo só para que "EM_REVISAO" apareça como
 *            "Em revisão", com a mesma cor, na Listagem, nos Detalhes, no
 *            formulário e no Dashboard.
 *
 *            Não depende de nenhum outro script. Expõe `window.formatos`.
 */

(function () {
  'use strict';

  var ROTULOS_STATUS = {
    ABERTA: 'Aberta',
    EM_ANDAMENTO: 'Em andamento',
    EM_REVISAO: 'Em revisão',
    CONCLUIDA: 'Concluída',
    CANCELADA: 'Cancelada',
  };
  var ROTULOS_PRIORIDADE = { CRITICA: 'Crítica', ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
  var ROTULOS_TIPO = {
    TAREFA: 'Tarefa',
    DEFEITO: 'Defeito',
    MELHORIA: 'Melhoria',
    DOCUMENTACAO: 'Documentação',
  };

  // Sufixo da classe .badge--* de components.css para cada valor.
  var CLASSE_STATUS = {
    ABERTA: 'aberta',
    EM_ANDAMENTO: 'andamento',
    EM_REVISAO: 'revisao',
    CONCLUIDA: 'concluida',
    CANCELADA: 'cancelada',
  };
  var CLASSE_PRIORIDADE = { CRITICA: 'critica', ALTA: 'alta', MEDIA: 'media', BAIXA: 'baixa' };

  /** 'AAAA-MM-DD' ou 'AAAA-MM-DD HH:MM:SS' -> 'DD/MM/AAAA'. */
  function data(texto) {
    var partes = texto.slice(0, 10).split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  /** 'AAAA-MM-DD HH:MM:SS' -> 'DD/MM/AAAA às HH:MM'. */
  function dataHora(texto) {
    return data(texto) + ' às ' + texto.slice(11, 16);
  }

  /** <span class="badge badge--X"> do padrão visual (docs/PADRAO-VISUAL.md). */
  function criarBadge(texto, classeModificadora) {
    var badge = document.createElement('span');
    badge.className = 'badge badge--' + classeModificadora;
    badge.textContent = texto;
    return badge;
  }

  window.formatos = {
    ROTULOS_STATUS: ROTULOS_STATUS,
    ROTULOS_PRIORIDADE: ROTULOS_PRIORIDADE,
    ROTULOS_TIPO: ROTULOS_TIPO,
    data: data,
    dataHora: dataHora,
    badgeStatus: function (status) {
      return criarBadge(ROTULOS_STATUS[status], CLASSE_STATUS[status]);
    },
    badgePrioridade: function (prioridade) {
      return criarBadge(ROTULOS_PRIORIDADE[prioridade], CLASSE_PRIORIDADE[prioridade]);
    },
    badgeTipo: function (tipo) {
      return criarBadge(ROTULOS_TIPO[tipo], 'tipo');
    },
  };
})();
