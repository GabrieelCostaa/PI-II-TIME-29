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

Cada tela é de autoria individual (escopo 4.5 e Reunião 2, item 8). Ao criar a sua,
troque o cabeçalho de autoria pelo seu nome.

| Arquivo | Tela | Responsável |
|---|---|---|
| `demandas.html` | Listagem de Demandas | Henrique Monteiro (@HenriqueVMonteiro) |
| `demanda-form.html` | Cadastro/Edição de Demanda | Henrique Monteiro (@HenriqueVMonteiro) |

`index.html` (Login), `dashboard.html` (Dashboard) e `demanda-detalhes.html` (Detalhes
da Demanda) estão em aberto para os três integrantes que entraram no grupo depois da
Reunião 2 — ver a branch `sem-telas` e as issues #1, #2 e #3. O CSS que essas telas usam
já existe em `components.css` ("Componentes da tela de Detalhes" e "Componentes do
Dashboard" em `../docs/PADRAO-VISUAL.md`); falta só o HTML de cada uma.

`_template.html` e os arquivos de `assets/` são artefatos compartilhados do grupo.
