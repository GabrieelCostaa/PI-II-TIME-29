/**
 * PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demanda-form.js
 * Autor: Matheus Milanez (@milanez8)
 * Descrição: Formulário de Cadastro de Demanda (Documento de Visão, seção 2.2.5).
 *            Reunião 3: validações em JavaScript. Reunião 5: integração com a API.
 *
 * O QUE ESTE ARQUIVO FAZ:
 * - exige sessão: sem login, volta para index.html; mostra o nome do usuário e o "Sair";
 * - carrega os projetos de GET /projetos e os responsáveis de GET /usuarios, ou
 *   seja, os dados vêm do banco e não do HTML;
 * - valida título, descrição, projeto, tipo, prioridade e prazo antes de enviar
 *   (essas validações NÃO substituem as do servidor, que são as que valem);
 * - envia a demanda com POST /demandas (via api.js, que manda o token);
 * - mostra ao usuário, na tela, as mensagens de erro devolvidas pela API
 *   (400, 403, 500...), por campo quando dá para identificar o campo e em um
 *   alerta geral nos demais casos.
 *
 * O QUE O SERVIDOR DECIDE (e a tela nunca envia): status inicial (Aberta),
 * data de criação e data da última atualização (2.2.3 e 2.2.5).
 */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("demanda-form");
  if (!form) return; // protege telas que não têm este formulário

  // ---------- Sessão: a tela só funciona para quem fez login ----------
  const usuario = usuarioAtual();
  if (!usuario) {
    window.location.href = "index.html";
    return;
  }
  document.getElementById("usuario-nome").textContent = usuario.nome;
  document.getElementById("sair").addEventListener("click", (evento) => {
    evento.preventDefault();
    encerrarSessao();
  });

  const campos = {
    titulo: document.getElementById("c-titulo"),
    descricao: document.getElementById("c-descricao"),
    projeto: document.getElementById("c-projeto"),
    responsavel: document.getElementById("c-responsavel"),
    tipo: document.getElementById("c-tipo"),
    prioridade: document.getElementById("c-prioridade"),
    prazo: document.getElementById("c-prazo"),
  };
  const botaoSalvar = document.getElementById("botao-salvar");
  const alertaErro = document.getElementById("form-erro");
  const alertaSucesso = document.getElementById("sucesso-alerta");

  const TIPOS_VALIDOS = ["TAREFA", "DEFEITO", "MELHORIA", "DOCUMENTACAO"]; // 2.2.1
  const PRIORIDADES_VALIDAS = ["BAIXA", "MEDIA", "ALTA", "CRITICA"]; // 2.2.2
  const TITULO_MIN = 5;
  const TITULO_MAX = 160; // mesmo limite do maxlength no HTML e da coluna titulo (schema.sql)
  const DESCRICAO_MAX = 5000; // mesmo limite aceito pelo servidor

  // ---------- Mensagens de erro ----------

  /** id do <span class="campo__erro"> correspondente a um campo (c-titulo -> titulo-erro). */
  function idDoErro(campo) {
    return `${campo.id.replace("c-", "")}-erro`;
  }

  /** Marca um campo como inválido: liga aria-invalid e mostra a mensagem de erro. */
  function marcarInvalido(campo, mensagem) {
    campo.setAttribute("aria-invalid", "true");
    const erro = document.getElementById(idDoErro(campo));
    if (erro) {
      erro.textContent = mensagem;
      erro.hidden = false;
    }
  }

  /** Limpa o estado de erro de um campo. */
  function marcarValido(campo) {
    campo.removeAttribute("aria-invalid");
    const erro = document.getElementById(idDoErro(campo));
    if (erro) {
      erro.hidden = true;
      erro.textContent = "";
    }
  }

  /** Mostra um erro geral (fora de campo) no alerta do topo do formulário. */
  function mostrarErroGeral(mensagem) {
    alertaErro.textContent = mensagem;
    alertaErro.hidden = false;
  }

  function limparMensagensGerais() {
    alertaErro.hidden = true;
    alertaErro.textContent = "";
    alertaSucesso.hidden = true;
    alertaSucesso.textContent = "";
  }

  // ---------- Validações em JavaScript (Reunião 3) ----------

  function validarTitulo() {
    const valor = campos.titulo.value.trim();
    if (valor.length === 0) {
      marcarInvalido(campos.titulo, "Informe um título para a demanda.");
      return false;
    }
    if (valor.length < TITULO_MIN) {
      marcarInvalido(campos.titulo, `O título precisa ter pelo menos ${TITULO_MIN} caracteres.`);
      return false;
    }
    if (valor.length > TITULO_MAX) {
      marcarInvalido(campos.titulo, `O título não pode passar de ${TITULO_MAX} caracteres.`);
      return false;
    }
    marcarValido(campos.titulo);
    return true;
  }

  function validarDescricao() {
    const valor = campos.descricao.value.trim();
    if (valor.length === 0) {
      marcarInvalido(campos.descricao, "Informe uma descrição para a demanda.");
      return false;
    }
    if (valor.length > DESCRICAO_MAX) {
      marcarInvalido(campos.descricao, `A descrição não pode passar de ${DESCRICAO_MAX} caracteres.`);
      return false;
    }
    marcarValido(campos.descricao);
    return true;
  }

  function validarProjeto() {
    if (campos.projeto.value === "") {
      marcarInvalido(campos.projeto, "Selecione o projeto ao qual esta demanda pertence.");
      return false;
    }
    marcarValido(campos.projeto);
    return true;
  }

  function validarTipo() {
    if (!TIPOS_VALIDOS.includes(campos.tipo.value)) {
      marcarInvalido(campos.tipo, "Selecione um tipo de demanda válido.");
      return false;
    }
    marcarValido(campos.tipo);
    return true;
  }

  function validarPrioridade() {
    if (!PRIORIDADES_VALIDAS.includes(campos.prioridade.value)) {
      marcarInvalido(campos.prioridade, "Selecione uma prioridade válida.");
      return false;
    }
    marcarValido(campos.prioridade);
    return true;
  }

  function validarPrazo() {
    const valor = campos.prazo.value; // "" quando vazio - o campo é opcional (2.2.5)
    if (valor === "") {
      marcarValido(campos.prazo);
      return true;
    }

    const dataEscolhida = new Date(`${valor}T00:00:00`);
    if (Number.isNaN(dataEscolhida.getTime())) {
      marcarInvalido(campos.prazo, "Informe uma data válida.");
      return false;
    }

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    if (dataEscolhida < hoje) {
      marcarInvalido(campos.prazo, "O prazo de finalização não pode ser uma data no passado.");
      return false;
    }

    // Feriado nacional (2.2.5): quem verifica é o servidor, que consulta a API
    // externa. A mensagem dele aparece aqui quando o envio é recusado.
    marcarValido(campos.prazo);
    return true;
  }

  const validadores = [
    validarTitulo, validarDescricao, validarProjeto, validarTipo, validarPrioridade, validarPrazo,
  ];

  // Feedback assim que o usuário sai do campo, antes mesmo de tentar enviar.
  campos.titulo.addEventListener("blur", validarTitulo);
  campos.descricao.addEventListener("blur", validarDescricao);
  campos.projeto.addEventListener("change", validarProjeto);
  campos.tipo.addEventListener("change", validarTipo);
  campos.prioridade.addEventListener("change", validarPrioridade);
  campos.prazo.addEventListener("change", validarPrazo);

  // ---------- Carga dos seletores a partir da API (dados do banco) ----------

  /** Acrescenta <option> a um <select> a partir de uma lista { id, nome }. */
  function preencherSelecao(selecao, itens) {
    itens.forEach((item) => {
      const opcao = document.createElement("option");
      opcao.value = item.id;
      opcao.textContent = item.nome;
      selecao.appendChild(opcao);
    });
  }

  async function carregarProjetos() {
    try {
      const projetos = await api.get("/projetos");
      campos.projeto.innerHTML = "";
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent =
        projetos.length > 0 ? "Selecione o projeto" : "Nenhum projeto disponível para o seu perfil";
      campos.projeto.appendChild(placeholder);
      preencherSelecao(campos.projeto, projetos);
    } catch (erro) {
      campos.projeto.innerHTML = '<option value="">Não foi possível carregar os projetos</option>';
      mostrarErroGeral(erro.message);
    }
  }

  async function carregarResponsaveis() {
    // GET /usuarios é exclusivo do Administrador (docs/API.md). Para Líder a API
    // responde 403: o seletor fica só com "Sem responsável", e a atribuição pode
    // ser feita depois, pelo Administrador ou na tela de detalhes.
    try {
      const usuarios = await api.get("/usuarios");
      preencherSelecao(campos.responsavel, usuarios);
    } catch (erro) {
      document.getElementById("responsavel-ajuda").textContent =
        "A lista de responsáveis só está disponível para o Administrador. " +
        "A atribuição pode ser feita depois.";
    }
  }

  // Membro da Equipe não cadastra demanda (2.1.2). O servidor devolve 403 de qualquer
  // jeito; aqui só evitamos que a pessoa preencha um formulário que não vai enviar.
  if (usuario.perfil === "MEMBRO_EQUIPE") {
    mostrarErroGeral("O seu perfil (Membro da Equipe) não pode cadastrar demandas.");
    botaoSalvar.disabled = true;
  }

  carregarProjetos();
  carregarResponsaveis();

  // ---------- Erros devolvidos pela API: mostrar no campo certo ----------

  /**
   * A API devolve uma mensagem em texto (400 com a regra violada). Quando dá para
   * saber de qual campo ela fala, o erro aparece junto do campo; senão (por exemplo
   * 403 de permissão ou falha de conexão), no alerta geral.
   */
  function mostrarErroDaApi(mensagem) {
    const texto = mensagem.toLowerCase();
    if (texto.includes("prazo") || texto.includes("feriado")) {
      marcarInvalido(campos.prazo, mensagem);
      campos.prazo.focus();
    } else if (texto.includes("responsável informado")) {
      marcarInvalido(campos.responsavel, mensagem);
      campos.responsavel.focus();
    } else if (texto.includes("projeto informado")) {
      marcarInvalido(campos.projeto, mensagem);
      campos.projeto.focus();
    } else {
      mostrarErroGeral(mensagem);
    }
  }

  // ---------- Envio ----------

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparMensagensGerais();

    const resultados = validadores.map((validar) => validar());
    if (!resultados.every(Boolean)) {
      // Foca o primeiro campo inválido, na ordem do formulário.
      const primeiroInvalido = Object.values(campos).find(
        (campo) => campo.getAttribute("aria-invalid") === "true"
      );
      if (primeiroInvalido) primeiroInvalido.focus();
      return;
    }

    // Corpo do POST /demandas (docs/API.md). Status e datas NÃO vão: o servidor define.
    const dados = {
      projetoId: Number(campos.projeto.value),
      titulo: campos.titulo.value.trim(),
      descricao: campos.descricao.value.trim(),
      tipo: campos.tipo.value,
      prioridade: campos.prioridade.value,
      responsavelId: campos.responsavel.value === "" ? null : Number(campos.responsavel.value),
      prazoFinalizacao: campos.prazo.value === "" ? null : campos.prazo.value,
    };

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando…";

    try {
      const demanda = await api.post("/demandas", dados);
      alertaSucesso.textContent =
        `Demanda #${demanda.id} cadastrada com o status Aberta no projeto ${demanda.projetoNome}. ` +
        "Ela já aparece na listagem de demandas.";
      alertaSucesso.hidden = false;
      form.reset();
      campos.prioridade.value = "MEDIA";
    } catch (erro) {
      mostrarErroDaApi(erro.message);
    } finally {
      botaoSalvar.disabled = usuario.perfil === "MEMBRO_EQUIPE";
      botaoSalvar.textContent = "Salvar demanda";
    }
  });
});
