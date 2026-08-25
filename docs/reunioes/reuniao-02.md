# Reunião 2 — Desenvolvimento inicial das interfaces

Documento original: [`Projeto_Integrador_II_Reuniao_2.docx`](Projeto_Integrador_II_Reuniao_2.docx)

## Objetivo

Transformar as principais telas do sistema em páginas visualizáveis no navegador,
usando **HTML e CSS**, sem integração com banco, API ou backend.

**A participação individual de cada integrante precisa ficar evidente.** Cada um
desenvolve uma tela.

## Limites desta etapa (item 9)

Não é exigido: integração com banco de dados, desenvolvimento de API, backend ou
implementação das regras de negócio.

> O backend e o banco já existem neste repositório como **arquitetura preparada** para
> as etapas seguintes. Isso não substitui nem antecipa nada do que a Reunião 2 cobra —
> o que vale nota aqui são as cinco telas em HTML/CSS, cada uma com autoria individual.

## Divisão das telas (item 3)

| Tela | Arquivo | Responsável |
|---|---|---|
| Login | `frontend/index.html` | Gabriel Costa (@GabrieelCostaa) |
| Dashboard | `frontend/dashboard.html` | Gabriel Costa (@GabrieelCostaa) |
| Detalhes da Demanda | `frontend/demanda-detalhes.html` | Gabriel Costa (@GabrieelCostaa) |
| Listagem de Demandas | `frontend/demandas.html` | Henrique Monteiro (@henriquevmonteiro) |
| Cadastro/Edição de Demanda | `frontend/demanda-form.html` | Henrique Monteiro (@henriquevmonteiro) |

> **Pendente:** o grupo tem cinco integrantes e o documento pede **uma tela por
> integrante**. Assim que os outros três forem adicionados ao repositório, três destas
> telas devem ser reatribuídas — o item 8 avalia individualmente e não aceita que um
> integrante desenvolva as telas em nome do grupo.

## O que cada tela precisa mostrar

Referências ao Documento de Visão:

- **Login** — autenticação por perfil (2.1). E-mail, senha e área para mensagem de erro.
- **Dashboard** (2.4) — total de demandas; quantidade por status (abertas, em
  andamento, em revisão, concluídas, canceladas); quantidade por prioridade e por tipo;
  demandas críticas em aberto; demandas próximas do prazo de finalização.
- **Listagem** (2.2.9 e 2.3) — tabela com título, tipo, prioridade, status, projeto,
  responsável, data de criação e prazo. Filtros por no mínimo dois critérios, busca
  textual por título ou descrição e ordenação dos resultados.
- **Cadastro/Edição** (2.2.5) — título, descrição, tipo, prioridade, projeto,
  responsável (pode ficar em branco) e prazo de finalização, com espaço para a mensagem
  de erro do prazo em feriado nacional.
- **Detalhes** (2.2.5, 2.2.6 e 2.2.7) — todos os dados da demanda, lista de comentários
  e histórico de alterações.

## Padrão visual (item 4)

Combinado e implementado em [`../PADRAO-VISUAL.md`](../PADRAO-VISUAL.md).
Comece abrindo [`frontend/_template.html`](../../frontend/_template.html) no navegador
e copiando o bloco de que precisa.

## Git e GitHub (item 5)

Regras completas em [`../GIT-WORKFLOW.md`](../GIT-WORKFLOW.md). Em resumo: branch
própria, commits próprios com mensagens claras, push para o repositório do grupo,
autoria identificável no histórico.

## GitHub Projects (item 6)

Cada integrante tem seu card, com responsável, status, **tempo efetivamente gasto** e
observações. Como preencher: [`../APONTAMENTO-ESFORCO.md`](../APONTAMENTO-ESFORCO.md).

## Checklist da apresentação (item 7)

- [ ] As cinco telas abrem no navegador
- [ ] Cada integrante identifica a tela pela qual foi responsável
- [ ] Os arquivos HTML e CSS estão no repositório
- [ ] O histórico de commits de cada integrante está visível
- [ ] As branches usadas estão publicadas
- [ ] Os cards correspondentes existem no GitHub Projects
- [ ] O tempo gasto por cada aluno está registrado

## Avaliação individual (item 8)

Não basta que um integrante desenvolva as telas em nome do grupo. Cada aluno apresenta
o que produziu, demonstra a contribuição no repositório e relaciona essa produção ao
registro no GitHub Projects.
