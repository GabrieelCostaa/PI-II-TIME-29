/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demanda-detalhes.js
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Liga a tela de Detalhes da Demanda à API (Reunião 5, itens 2.2 e
 *            3). Carrega a demanda (GET /demandas/:id), os comentários e o
 *            histórico; muda o status (PATCH /demandas/:id/status), cancela
 *            (POST /demandas/:id/cancelar) e registra comentários
 *            (POST /demandas/:id/comentarios).
 *
 *            A tela decide apenas QUAIS botões mostrar para cada perfil. Se a
 *            ação é permitida quem decide é a API - e a resposta dela (403 de
 *            perfil, 409 de transição inválida, 400 de dado inválido) aparece
 *            no alerta de erro da página, não só no console.
 *
 *            Depende de api.js, sessao.js (com data-exigir-login) e formatos.js.
 */

(function () {
  'use strict';

  var usuario = usuarioAtual();
  // Sem sessão, sessao.js já está redirecionando para o login.
  if (!usuario) return;

  var idDemanda = new URLSearchParams(window.location.search).get('id');
  var caminho = '/demandas/' + encodeURIComponent(idDemanda);
  // Administrador e Líder de Projeto editam, cancelam e fazem qualquer transição.
  var ehGestor = usuario.perfil !== 'MEMBRO_EQUIPE';

  /** Última versão da demanda devolvida pela API; relida depois de cada ação. */
  var demanda = null;

  /** Etapas do fluxo principal, na ordem em que aparecem no card do ciclo. */
  var ETAPAS_DO_CICLO = ['ABERTA', 'EM_ANDAMENTO', 'EM_REVISAO', 'CONCLUIDA'];

  /**
   * Botões de mudança de status oferecidos em cada status (escopo 2.2.4). Só há
   * um botão primário por status, como pede o padrão visual. Concluída e
   * Cancelada são finais: não oferecem nada.
   */
  var ACOES_POR_STATUS = {
    ABERTA: [{ destino: 'EM_ANDAMENTO', rotulo: 'Iniciar demanda', principal: true }],
    EM_ANDAMENTO: [{ destino: 'EM_REVISAO', rotulo: 'Enviar para revisão', principal: true }],
    EM_REVISAO: [
      { destino: 'EM_ANDAMENTO', rotulo: 'Devolver para Em andamento', principal: false },
      { destino: 'CONCLUIDA', rotulo: 'Concluir demanda', principal: true },
    ],
    CONCLUIDA: [],
    CANCELADA: [],
  };

  /** Como cada campo do histórico entra na frase "Alterou ___ de X para Y". */
  var NOMES_DOS_CAMPOS = {
    STATUS: 'o status',
    PRIORIDADE: 'a prioridade',
    TIPO: 'o tipo',
    TITULO: 'o título',
    RESPONSAVEL: 'o responsável',
    PRAZO_FINALIZACAO: 'o prazo de finalização',
  };

  var areaErro = document.getElementById('erro');
  var areaSucesso = document.getElementById('sucesso');
  var areaAcoes = document.getElementById('acoes');
  var botaoCancelar = document.getElementById('botao-cancelar');
  var listaComentarios = document.getElementById('lista-comentarios');
  var listaHistorico = document.getElementById('lista-historico');
  var formComentario = document.getElementById('form-comentario');
  var campoComentario = document.getElementById('novo-comentario');
  var erroComentario = document.getElementById('comentario-erro');

  // ---------- Mensagens ----------

  function mostrarErro(mensagem) {
    areaSucesso.hidden = true;
    areaErro.textContent = mensagem;
    areaErro.hidden = false;
  }

  /**
   * Mostra a mensagem de confirmação de uma ação (ex.: "Comentário registrado.") e
   * esconde o erro anterior.
   */
  function mostrarSucesso(mensagem) {
    areaErro.hidden = true;
    areaSucesso.textContent = mensagem;
    areaSucesso.hidden = false;
  }

  /** Esconde as mensagens de erro e de sucesso antes de uma nova ação. */
  function limparMensagens() {
    areaErro.hidden = true;
    areaSucesso.hidden = true;
  }

  // ---------- Desenho da demanda ----------

  function escrever(id, texto) {
    document.getElementById(id).textContent = texto;
  }

  /** Membro só move demanda atribuída a ele, e só até Em revisão (escopo 2.1.3). */
  function podeMudarStatus() {
    if (ehGestor) return true;
    return demanda.responsavelId === usuario.id && demanda.status !== 'EM_REVISAO';
  }

  /** "Editar" e os botões de status que fazem sentido para o status e o perfil. */
  function desenharAcoes() {
    areaAcoes.textContent = '';

    // A API recusa (409) a edição de demanda concluída, então o botão nem
    // aparece nesse caso - em vez de levar a um formulário que daria erro.
    if (ehGestor && demanda.status !== 'CONCLUIDA') {
      var editar = document.createElement('a');
      editar.href = 'demanda-form.html?id=' + demanda.id;
      editar.className = 'botao botao--secundario';
      editar.textContent = 'Editar';
      areaAcoes.appendChild(editar);
    }

    if (podeMudarStatus()) {
      ACOES_POR_STATUS[demanda.status].forEach(function (acao) {
        var botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'botao ' + (acao.principal ? 'botao--primario' : 'botao--secundario');
        botao.textContent = acao.rotulo;
        botao.addEventListener('click', function () {
          executar(
            api.patch(caminho + '/status', { status: acao.destino }),
            'Status alterado para ' + formatos.ROTULOS_STATUS[acao.destino] + '.',
          );
        });
        areaAcoes.appendChild(botao);
      });
    }

    // Cancelar vale em qualquer status, menos nos dois finais (2.2.4).
    var emAberto = demanda.status !== 'CONCLUIDA' && demanda.status !== 'CANCELADA';
    botaoCancelar.hidden = !(ehGestor && emAberto);
  }

  /**
   * Cria um item da linha do "Ciclo de vida" (ex.: Em revisão), com a classe que
   * indica se é a etapa atual, já passada ou futura.
   */
  function criarEtapa(rotulo, classe) {
    var etapa = document.createElement('li');
    etapa.className = classe;
    var marca = document.createElement('span');
    marca.className = 'ciclo__marca';
    marca.setAttribute('aria-hidden', 'true');
    etapa.appendChild(marca);
    etapa.appendChild(document.createTextNode(rotulo));
    return etapa;
  }

  /** Card do ciclo de vida: o que já passou, onde está e, se for o caso, o cancelamento. */
  function desenharCiclo() {
    var ciclo = document.getElementById('ciclo');
    var cancelada = demanda.status === 'CANCELADA';
    var posicaoAtual = ETAPAS_DO_CICLO.indexOf(demanda.status);

    ciclo.textContent = '';
    ciclo.classList.toggle('ciclo--cancelado', cancelada);

    ETAPAS_DO_CICLO.forEach(function (etapa, posicao) {
      var classe = 'ciclo__etapa';
      if (!cancelada && posicao < posicaoAtual) classe += ' ciclo__etapa--concluida';
      if (!cancelada && posicao === posicaoAtual) classe += ' ciclo__etapa--atual';
      ciclo.appendChild(criarEtapa(formatos.ROTULOS_STATUS[etapa], classe));
    });

    if (cancelada) {
      ciclo.appendChild(
        criarEtapa(formatos.ROTULOS_STATUS.CANCELADA, 'ciclo__etapa ciclo__etapa--cancelada'),
      );
    }
  }

  /**
   * Preenche a tela com os dados da demanda: título, etiquetas de
   * status/prioridade/tipo, descrição, informações laterais, ciclo de vida e botões de
   * ação.
   */
  function desenharDemanda() {
    document.title = 'Demanda #' + demanda.id + ' — Demandas TIME 29';
    escrever('trilha-atual', '#' + demanda.id);

    var numero = document.createElement('span');
    numero.className = 'demanda__numero';
    numero.textContent = '#' + demanda.id;

    var identificacao = document.getElementById('identificacao');
    identificacao.textContent = '';
    [
      numero,
      formatos.badgeStatus(demanda.status),
      formatos.badgePrioridade(demanda.prioridade),
      formatos.badgeTipo(demanda.tipo),
    ].forEach(function (elemento) {
      identificacao.appendChild(elemento);
    });

    escrever('titulo', demanda.titulo);
    escrever('descricao', demanda.descricao || 'Sem descrição.');
    escrever('info-projeto', demanda.projetoNome);
    escrever('info-responsavel', demanda.responsavelNome || 'Não atribuído');
    escrever(
      'info-prazo',
      demanda.prazoFinalizacao ? formatos.data(demanda.prazoFinalizacao) : 'Sem prazo',
    );
    escrever('info-criacao', formatos.dataHora(demanda.criadoEm));
    escrever('info-atualizacao', formatos.dataHora(demanda.atualizadoEm));

    desenharAcoes();
    desenharCiclo();
    document.getElementById('conteudo').hidden = false;
  }

  // ---------- Comentários e histórico ----------

  /** Item das listas de comentários e de histórico (.linha-tempo do padrão visual). */
  function criarItemLinhaTempo(autor, quando, texto, classeDoTexto) {
    var item = document.createElement('li');
    item.className = 'linha-tempo__item';

    var cabecalho = document.createElement('div');
    cabecalho.className = 'linha-tempo__cabecalho';
    var nome = document.createElement('span');
    nome.className = 'linha-tempo__autor';
    nome.textContent = autor;
    var momento = document.createElement('span');
    momento.textContent = quando;
    cabecalho.appendChild(nome);
    cabecalho.appendChild(momento);

    var paragrafo = document.createElement('p');
    if (classeDoTexto) paragrafo.className = classeDoTexto;
    paragrafo.textContent = texto;

    item.appendChild(cabecalho);
    item.appendChild(paragrafo);
    return item;
  }

  /** Troca o conteúdo de uma .linha-tempo pelos itens ou, sem itens, pela mensagem. */
  function preencherLinhaTempo(lista, itens, mensagemSeVazia) {
    lista.textContent = '';

    if (itens.length === 0) {
      var vazio = document.createElement('li');
      vazio.className = 'texto-suave texto-sm';
      vazio.textContent = mensagemSeVazia;
      lista.appendChild(vazio);
      return;
    }

    itens.forEach(function (item) {
      lista.appendChild(item);
    });
  }

  /** Monta a lista de comentários (autor, data/hora e texto) e atualiza o contador. */
  function desenharComentarios(comentarios) {
    escrever('contador-comentarios', '(' + comentarios.length + ')');
    preencherLinhaTempo(
      listaComentarios,
      comentarios.map(function (comentario) {
        return criarItemLinhaTempo(
          comentario.usuarioNome,
          formatos.dataHora(comentario.criadoEm),
          comentario.texto,
        );
      }),
      'Nenhum comentário ainda.',
    );
  }

  /** O valor gravado no histórico, escrito como aparece no resto da tela. */
  function valorLegivel(campo, valor) {
    if (valor === null) return null;
    if (campo === 'STATUS' || campo === 'CANCELAMENTO') return formatos.ROTULOS_STATUS[valor] || valor;
    if (campo === 'PRIORIDADE') return formatos.ROTULOS_PRIORIDADE[valor] || valor;
    if (campo === 'TIPO') return formatos.ROTULOS_TIPO[valor] || valor;
    if (campo === 'PRAZO_FINALIZACAO') return formatos.data(valor);
    return valor;
  }

  /**
   * Monta a frase de um registro do histórico a partir do campo e dos valores
   * devolvidos pela API - no formato dos exemplos do escopo (2.2.7):
   * "alterou o status da demanda de Aberta para Em andamento".
   */
  function fraseDoHistorico(registro) {
    var de = valorLegivel(registro.campo, registro.valorAnterior);
    var para = valorLegivel(registro.campo, registro.valorNovo);

    switch (registro.campo) {
      case 'CRIACAO':
        return 'Criou a demanda.';
      case 'CANCELAMENTO':
        return 'Cancelou a demanda (estava ' + de + ').';
      case 'DESCRICAO':
        return 'Alterou a descrição.';
      case 'RESPONSAVEL':
        if (de === null) return 'Atribuiu a demanda a ' + para + '.';
        if (para === null) return 'Removeu o responsável (era ' + de + ').';
        break;
      case 'PRAZO_FINALIZACAO':
        if (de === null) return 'Definiu o prazo de finalização para ' + para + '.';
        if (para === null) return 'Removeu o prazo de finalização (era ' + de + ').';
        break;
    }
    return 'Alterou ' + NOMES_DOS_CAMPOS[registro.campo] + ' de ' + de + ' para ' + para + '.';
  }

  /**
   * Monta a lista do histórico de alterações, transformando cada registro numa frase
   * legível.
   */
  function desenharHistorico(registros) {
    preencherLinhaTempo(
      listaHistorico,
      registros.map(function (registro) {
        return criarItemLinhaTempo(
          registro.usuarioNome,
          formatos.dataHora(registro.criadoEm),
          fraseDoHistorico(registro),
          'texto-sm',
        );
      }),
      'Nenhuma alteração registrada.',
    );
  }

  /** Busca os comentários na API e desenha a lista. */
  function carregarComentarios() {
    return api.get(caminho + '/comentarios').then(desenharComentarios);
  }

  /** Busca o histórico na API e desenha a lista. */
  function carregarHistorico() {
    return api.get(caminho + '/historico').then(desenharHistorico);
  }

  // ---------- Ações ----------

  /** Trava os botões de ação enquanto uma requisição está em andamento. */
  function travarAcoes(travado) {
    areaAcoes.querySelectorAll('button').forEach(function (botao) {
      botao.disabled = travado;
    });
    botaoCancelar.disabled = travado;
  }

  /**
   * Envia uma alteração da demanda. A API devolve a demanda já atualizada, que
   * é redesenhada junto com o histórico (toda alteração gera um registro). Se a
   * API recusar, a mensagem dela aparece no alerta de erro.
   */
  function executar(requisicao, mensagemDeSucesso) {
    limparMensagens();
    travarAcoes(true);

    return requisicao
      .then(function (atualizada) {
        demanda = atualizada;
        desenharDemanda();
        mostrarSucesso(mensagemDeSucesso);
        return carregarHistorico();
      })
      .catch(function (erro) {
        mostrarErro(erro.message);
      })
      .finally(function () {
        travarAcoes(false);
      });
  }

  botaoCancelar.addEventListener('click', function () {
    var confirmou = window.confirm(
      'Cancelar esta demanda? Ela continua registrada, com o status Cancelada, ' +
        'e não poderá mais mudar de status.',
    );
    if (confirmou) executar(api.post(caminho + '/cancelar'), 'Demanda cancelada.');
  });

  formComentario.addEventListener('submit', function (evento) {
    evento.preventDefault();
    limparMensagens();

    // Validação em JavaScript: comentário em branco nem chega a ser enviado. O
    // servidor valida de novo (400) - esta checagem não substitui a dele.
    var texto = campoComentario.value.trim();
    if (!texto) {
      erroComentario.textContent = 'Escreva o comentário antes de enviar.';
      erroComentario.hidden = false;
      campoComentario.setAttribute('aria-invalid', 'true');
      campoComentario.focus();
      return;
    }
    erroComentario.hidden = true;
    campoComentario.removeAttribute('aria-invalid');

    var botaoComentar = document.getElementById('botao-comentar');
    botaoComentar.disabled = true;

    api
      .post(caminho + '/comentarios', { texto: texto })
      .then(function () {
        campoComentario.value = '';
        mostrarSucesso('Comentário registrado.');
        return carregarComentarios();
      })
      .catch(function (erro) {
        mostrarErro(erro.message);
      })
      .finally(function () {
        botaoComentar.disabled = false;
      });
  });

  // ---------- Carga inicial ----------

  document.addEventListener('DOMContentLoaded', function () {
    if (!idDemanda) {
      mostrarErro('Nenhuma demanda foi informada. Volte para a listagem e escolha uma demanda.');
      return;
    }

    api
      .get(caminho)
      .then(function (recebida) {
        demanda = recebida;
        desenharDemanda();
        // O formulário de edição volta para cá com ?salvo=1 depois de gravar.
        if (new URLSearchParams(window.location.search).has('salvo')) {
          mostrarSucesso('Alterações salvas.');
        }
        return Promise.all([carregarComentarios(), carregarHistorico()]);
      })
      .catch(function (erro) {
        mostrarErro(erro.message);
      });
  });
})();
