/**
 * PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: frontend/assets/js/demanda-form.js
 * Autor: Matheus Milanez (@milanez8)
 * Descrição: Validações em JavaScript do formulário de Cadastro/Edição de
 *            Demanda (Reunião 3, item 2.1), sobre os campos definidos no
 *            Documento de Visão, seção 2.2.5.
 *
 * O QUE ESTE ARQUIVO FAZ:
 * - impede o envio do formulário enquanto título, projeto, tipo ou
 *   prioridade estiverem vazios/ inválidos;
 * - valida o tamanho mínimo e máximo do título;
 * - valida que o prazo de finalização, quando informado, é uma data válida
 *   e não é anterior à data de hoje;
 * - mostra a mensagem de erro certa em cada .campo__erro e alterna
 *   aria-invalid, sem usar style inline;
 * - quando tudo passa, exibe a confirmação de que os dados estão prontos
 *   para envio.
 *
 * O QUE ESTE ARQUIVO NÃO FAZ (fora do escopo desta etapa - Reunião 3, item 3):
 * - não verifica se o prazo cai em feriado nacional. Isso depende da API
 *   externa prevista no escopo (2.2.5) e entra numa etapa posterior, junto
 *   com a integração real do formulário com o back-end.
 */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("demanda-form");
  if (!form) return; // protege telas que não têm este formulário

  const campos = {
    titulo: document.getElementById("c-titulo"),
    projeto: document.getElementById("c-projeto"),
    tipo: document.getElementById("c-tipo"),
    prioridade: document.getElementById("c-prioridade"),
    prazo: document.getElementById("c-prazo"),
  };

  const TIPOS_VALIDOS = ["TAREFA", "DEFEITO", "MELHORIA", "DOCUMENTACAO"]; // 2.2.1
  const PRIORIDADES_VALIDAS = ["BAIXA", "MEDIA", "ALTA", "CRITICA"]; // 2.2.2
  const TITULO_MIN = 5;
  const TITULO_MAX = 160; // mesmo limite do maxlength no HTML e da coluna titulo (schema.sql)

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

    // A checagem de feriado nacional (2.2.5) entra quando a API externa for
    // integrada; nesta etapa a data só precisa ser válida e não estar no passado.
    marcarValido(campos.prazo);
    return true;
  }

  const validadores = [validarTitulo, validarProjeto, validarTipo, validarPrioridade, validarPrazo];

  // Feedback assim que o usuário sai do campo, antes mesmo de tentar enviar.
  campos.titulo.addEventListener("blur", validarTitulo);
  campos.projeto.addEventListener("change", validarProjeto);
  campos.tipo.addEventListener("change", validarTipo);
  campos.prioridade.addEventListener("change", validarPrioridade);
  campos.prazo.addEventListener("change", validarPrazo);

  form.addEventListener("submit", (evento) => {
    evento.preventDefault();

    const resultados = validadores.map((validar) => validar());
    const formularioValido = resultados.every(Boolean);
    const alertaSucesso = document.getElementById("sucesso-alerta");

    if (!formularioValido) {
      if (alertaSucesso) alertaSucesso.hidden = true;
      // Foca o primeiro campo inválido, na ordem do formulário.
      const primeiroInvalido = Object.values(campos).find(
        (campo) => campo.getAttribute("aria-invalid") === "true"
      );
      if (primeiroInvalido) primeiroInvalido.focus();
      return;
    }

    // Etapa sem back-end (Reunião 3, item 2.1): ainda não há API para salvar
    // a demanda de fato. A confirmação abaixo mostra que a validação passou;
    // o envio real entra quando o formulário for ligado à API do backend.
    if (alertaSucesso) alertaSucesso.hidden = false;
    form.reset();
  });
});
