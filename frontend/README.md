# Frontend — PI-II-TIME-29

Interface do Sistema de Acompanhamento de Demandas, em **HTML5 + CSS3 + JavaScript**.

Não há build nem servidor: abra o arquivo `.html` direto no navegador (ou use a
extensão *Live Server* do VS Code).

## Padrão visual do grupo

Está inteiramente em `assets/css/`, dividido em três arquivos:

| Arquivo | Conteúdo |
|---|---|
| `base.css` | variáveis (cores, tipografia, espaçamento), reset e utilitários |
| `layout.css` | cabeçalho, menu, container e grades |
| `components.css` | botões, formulários, tabelas, cards, badges, alertas |

**`_template.html` é o modelo de referência.** Abra-o no navegador para ver todos
os componentes prontos, copie o bloco que precisar e cole na sua tela.

Duas regras que mantêm a unidade visual exigida pela Reunião 2 (item 4):

1. Use apenas as variáveis de `base.css` — nenhum código de cor escrito à mão.
2. Copie o `<header class="cabecalho">` do template sem alterações; troque só qual
   link recebe `.menu__link--ativo`.

## Telas e responsáveis

Cada tela é de autoria individual (escopo 4.5 e Reunião 2, item 8) e traz o autor no
cabeçalho do arquivo; quem altera o arquivo de outra pessoa se identifica como coautor.

| Arquivo | Tela | Autor (cabeçalho do arquivo) | Script da tela |
|---|---|---|---|
| `index.html` | Login | Murilo Joaquim (@mu12348) | `login.js` |
| `dashboard.html` | Dashboard | Matheus Kusuki (@matheuskusukii) | `dashboard.js` |
| `demandas.html` | Listagem de Demandas | Henrique Monteiro (@HenriqueVMonteiro) | `demandas.js` |
| `demanda-form.html` | Cadastro/Edição de Demanda | Henrique Monteiro (@HenriqueVMonteiro), com Matheus Milanez (@milanez8) | `demanda-form.js` (validações e cadastro) e `demanda-form-dados.js` (seletores e edição) |
| `demanda-detalhes.html` | Detalhes da Demanda | Henrique Monteiro (@HenriqueVMonteiro) | `demanda-detalhes.js` |

## Scripts compartilhados

Carregados nesta ordem, antes do script da tela:

| Arquivo | O que faz |
|---|---|
| `assets/js/api.js` | cliente HTTP: URL da API, token no cabeçalho e mensagem de erro devolvida pelo backend |
| `assets/js/sessao.js` | com `data-exigir-login`, manda para o Login quem não tem sessão válida; preenche o nome e o perfil no cabeçalho e liga o **Sair** |
| `assets/js/formatos.js` | rótulos e badges de status, prioridade e tipo, e o formato das datas |

Nenhuma tela guarda dado fixo no HTML: tudo vem da API. Quando a API recusa uma ação
(400, 403, 404, 409) ou está fora do ar, a mensagem aparece na própria tela, no
`.alerta--erro` ou junto do campo.

`_template.html` e os arquivos de `assets/css/` são artefatos compartilhados do grupo.
