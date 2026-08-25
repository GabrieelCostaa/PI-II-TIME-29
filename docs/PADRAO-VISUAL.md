# Padrão visual do grupo — PI-II-TIME-29

Atende ao **item 4 da Reunião 2**: o grupo deve combinar um padrão visual básico
antes do desenvolvimento, para que as cinco telas apresentem unidade. O documento
dispensa Figma ou protótipo — o padrão é a própria implementação em HTML e CSS.

Implementação em [`frontend/assets/css/`](../frontend/assets/css/).
Modelo navegável em [`frontend/_template.html`](../frontend/_template.html) — **abra-o
no navegador antes de começar sua tela.**

## As duas regras que garantem a unidade

1. **Nenhum código de cor escrito à mão em arquivo de tela.** Use as variáveis de
   `base.css` (`var(--cor-primaria)`, `var(--esp-4)`, …).
2. **O cabeçalho é copiado sem alterações** do `_template.html`. Muda apenas qual link
   recebe a classe `.menu__link--ativo`.

## Cores

| Variável | Valor | Uso |
|---|---|---|
| `--cor-primaria` | `#2b4c7e` | cabeçalho, botão principal, links |
| `--cor-primaria-escura` | `#1e3a63` | hover do botão principal |
| `--cor-primaria-clara` | `#eaf0f8` | linha da tabela sob o cursor, foco |
| `--cor-fundo` | `#f4f6f9` | fundo da página |
| `--cor-superficie` | `#ffffff` | cards, tabelas, formulários |
| `--cor-borda` | `#d9dfe7` | bordas e divisores |
| `--cor-texto` | `#1f2933` | texto principal |
| `--cor-texto-suave` | `#64748b` | rótulos e textos de apoio |

Cores de significado: `--cor-sucesso` (verde), `--cor-atencao` (âmbar),
`--cor-erro` (vermelho), `--cor-info` (azul), `--cor-neutra` (cinza), cada uma com a
variante `-fundo` para uso em badges e alertas.

## Tipografia

Família: `'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` — fontes do próprio
sistema, sem download, para que as telas abram igual em qualquer máquina do grupo.

| Variável | Tamanho | Uso |
|---|---|---|
| `--texto-xs` | 12px | badges, legendas, cabeçalho de tabela |
| `--texto-sm` | 14px | tabelas, rótulos, botões |
| `--texto-md` | 16px | corpo |
| `--texto-lg` | 20px | título de card |
| `--texto-xl` | 24px | título de página |
| `--texto-2xl` | 32px | números do Dashboard |

## Espaçamento

Escala de 4px: `--esp-1` (4px) · `--esp-2` (8px) · `--esp-3` (12px) · `--esp-4` (16px)
· `--esp-5` (24px) · `--esp-6` (32px) · `--esp-7` (48px).

Usar sempre a escala evita que uma tela tenha 15px de respiro e a vizinha 18px — é o
tipo de diferença que salta aos olhos quando as cinco telas são apresentadas juntas.

## Botões

| Classe | Quando usar |
|---|---|
| `.botao .botao--primario` | ação principal — **no máximo uma por tela** |
| `.botao .botao--secundario` | ações de apoio (filtrar, voltar, cancelar edição) |
| `.botao .botao--perigo` | apenas "Cancelar demanda" |

Modificadores: `.botao--bloco` (largura total, usado no Login) e `.botao--pequeno`
(ações dentro de linha de tabela).

## Badges

Um badge por conceito, sempre com as mesmas cores em todas as telas.

**Status** (escopo 2.2.3) — `.badge--aberta` (azul) · `.badge--andamento` (âmbar) ·
`.badge--revisao` (roxo) · `.badge--concluida` (verde) · `.badge--cancelada` (cinza)

**Prioridade** (2.2.2) — `.badge--critica` (vermelho sólido, a única cor cheia do
sistema) · `.badge--alta` (vermelho claro) · `.badge--media` (âmbar) · `.badge--baixa`
(cinza)

**Tipo** (2.2.1) — `.badge--tipo`, neutro com borda: o tipo classifica, mas não indica
urgência, então não compete visualmente com o resto.

## Formulários

Cada campo é um `.campo` com `.campo__rotulo` e `.campo__entrada` / `.campo__selecao` /
`.campo__area`. Campo obrigatório recebe `.campo__rotulo--obrigatorio` (asterisco
vermelho automático).

Textos auxiliares: `.campo__ajuda` (cinza) e `.campo__erro` (vermelho) — este último é
o que exibe a recusa do prazo em feriado nacional (escopo 2.2.5).

## Tabelas

Sempre dentro de `.tabela-envolucro`, que dá a borda, a sombra e a rolagem horizontal
em telas estreitas. Cabeçalhos em maiúsculas e cinza; linha realçada sob o cursor;
`.tabela th--ordenavel` marca as colunas que ordenam a listagem (escopo 2.3).

Quando o filtro não retorna nada, use `.tabela-vazia` com uma frase explicativa — não
deixe a tabela simplesmente vazia.

## Alertas

`.alerta--sucesso` · `.alerta--erro` · `.alerta--atencao` · `.alerta--info`,
posicionados no topo do conteúdo da página.

## Componentes da tela de Detalhes

Acrescentados junto com `demanda-detalhes.html` e disponíveis para as demais telas:

| Classe | Para que serve |
|---|---|
| `.trilha` | trilha de navegação (*breadcrumb*), com `.trilha__separador` e `.trilha__atual` |
| `.demanda__topo` | identificação da demanda à esquerda, ações à direita |
| `.demanda__identificacao` | linha com o número e os badges de status, prioridade e tipo |
| `.ciclo` | painel do ciclo de vida (escopo 2.2.4), com `--concluida`, `--atual` e `--cancelada` |
| `.comentario-form` | formulário de novo comentário, separado da lista por uma linha |

## Componentes do Dashboard

| Classe | Para que serve |
|---|---|
| `.barra` | barra de distribuição: rótulo, trilho proporcional e quantidade |
| `.barra__preenchimento--critica/alta/media/baixa` | escala de cor das prioridades |
| `.painel` | card com lista de ponta a ponta, para a linha inteira ser clicável |
| `.lista-demandas__item` | linha da lista, com título, prazo e projeto/responsável |
| `.painel__vazio` | mensagem quando o painel não tem nenhum item |
| `.grade-dupla` | duas colunas iguais, viram uma só abaixo de 860px |
| `a.indicador` | o indicador funcionando como link para a Listagem filtrada |

A escala de prioridade tem tokens próprios (`--cor-prio-critica` … `--cor-prio-baixa`)
porque as cores dos badges não servem para barras: `.badge--critica` e `.badge--alta`
usam o mesmo vermelho, e lado a lado num gráfico ficariam indistinguíveis.

## Ocultar elementos

Use o atributo `hidden` do HTML, nunca `style="display:none"`. O `base.css` já traz
`[hidden] { display: none !important; }` — necessário porque `.botao` define
`display: inline-flex`, que sozinho venceria o `hidden` do navegador e deixaria o
elemento visível.

## Acessibilidade

O padrão já resolve o básico; mantenha ao escrever suas telas:

- `:focus-visible` com contorno azul em toda a aplicação — navegação por teclado.
- Todo `<input>` tem `<label>` associado por `for`/`id`.
- Use `.sr-apenas` para dar um `<caption>` às tabelas.
- As combinações de cor dos badges e alertas atendem ao contraste mínimo WCAG AA.

## Responsividade

Sem framework. Três pontos de quebra:

- **860px** — a grade de detalhes vira coluna única.
- **640px** — o cabeçalho deixa de ser fixo e o menu ganha rolagem horizontal.
- As grades `.grade-indicadores` e `.grade-formulario` usam `auto-fit` com
  `minmax()` — reorganizam-se sozinhas, sem media query.

## Bootstrap

Não é usado. O item 2 da Reunião 2 o dispensa nesta etapa, e o escopo (seção 3) o
trata como opcional. Se o grupo decidir adotá-lo depois, a decisão deve ser conjunta e
este documento precisa ser atualizado junto.
