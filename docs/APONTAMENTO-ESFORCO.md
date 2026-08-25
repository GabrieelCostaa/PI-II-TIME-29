# Apontamento de esforço no GitHub Projects — PI-II-TIME-29

Este é o documento mais importante do repositório para a **nota de todos**.

> ⚠️ Escopo 4.6: *"Se os orientadores perceberem que as equipes não estejam apontando
> corretamente o esforço, ou que estejam mascarando o trabalho, ou até mesmo colocando
> cards apenas para dizer que estão usando a ferramenta, mas sem qualquer intenção real
> de aprendizado ou uso efetivo, **toda a equipe poderá ser desclassificada antes de ir
> para a banca**."*

Não é uma formalidade. É o único item do escopo cuja penalidade é a desclassificação
do grupo inteiro.

## Onde fica

**Projeto:** PI-II-TIME-29 — Projeto Integrador II
(aba **Projects** do repositório)

## O que todo card precisa ter

O item 6 da Reunião 2 lista cinco informações obrigatórias. No nosso quadro:

| Exigido pelo documento | Onde preencher |
|---|---|
| nome da atividade | **título** da issue |
| integrante responsável | **Assignee** |
| status da atividade | campo **Status** |
| tempo efetivamente gasto | campo **Tempo Gasto (h)** |
| observações sobre o desenvolvimento | campo **Observações** |

Mais três campos nossos: **Tempo Estimado (h)**, **Etapa** (a qual reunião a atividade
pertence) e **Categoria** (Frontend, Backend, Banco, Documentação, Infra).

### Estimado x Gasto — para que servem os dois

| Campo | Quando preencher | Para que serve |
|---|---|---|
| **Tempo Estimado (h)** | ao criar o card, **antes** de começar | distribuir o trabalho entre os cinco e enxergar se a carga do semestre fecha |
| **Tempo Gasto (h)** | ao **concluir** a atividade | é o número que o escopo cobra e que alimenta a Ficha de Atividades Autônomas |

O estimado é um palpite e pode errar — inclusive é útil que erre, porque comparar os
dois mostra onde o grupo subestima o próprio trabalho. **O que vale nota é o gasto.**
Nunca copie o estimado para o gasto por preguiça: o escopo chama isso de mascarar o
trabalho.

## Status — o que cada um significa

| Status | Significado |
|---|---|
| **Backlog** | atividade prevista, ainda sem responsável definido |
| **A fazer** | tem responsável e vai começar |
| **Em andamento** | alguém está trabalhando nela agora |
| **Em revisão** | Pull Request aberto, aguardando revisão do colega |
| **Concluído** | mergeada em `develop` e funcionando |

## Como apontar as horas

1. **Aponte a hora real.** Se levou 1,5 h, escreva `1.5` — não arredonde para 3 porque
   "parece pouco", nem para 1 porque "demorei demais". O escopo pede esforço real, e
   horas idênticas em todos os cards são o padrão mais fácil de detectar.
2. **Aponte ao terminar**, enquanto ainda lembra. Reconstruir de memória na véspera da
   reunião produz números inventados — e é exatamente o que o escopo chama de
   displicência.
3. **Some, não substitua.** Se a atividade voltou para você depois da revisão, some as
   horas novas ao valor já registrado e explique em **Observações**.
4. **Use decimais**: 30 min = `0.5`, 45 min = `0.75`, 1 h 20 min ≈ `1.3`.
5. **Se não fez, não aponte.** Card sem trabalho real é a definição de "card apenas
   para dizer que está usando a ferramenta".

## O que conta como esforço

Conta muito mais coisa do que só escrever código:

- programar, testar e corrigir;
- estudar a tecnologia antes de conseguir programar (conta, sim, e é frequente);
- desenhar telas e definir o padrão visual;
- escrever documentação e o README;
- revisar Pull Request de colega;
- reuniões de alinhamento do grupo;
- configurar ambiente, Docker, banco.

Cada uma dessas atividades merece um card. Um único card genérico chamado "Fazer o
projeto" com 38 horas é o oposto do que o componente curricular quer ensinar.

## A Ficha de Atividades Autônomas (38 horas)

O escopo (4.6) determina que os registros do GitHub Projects sirvam de **base para o
preenchimento da Ficha de Atividades Autônomas**, correspondente a **38 horas**. A
ficha será entregue pelo professor no momento oportuno.

Consequência prática: se você apontar as horas ao longo do semestre, preencher a ficha
é copiar os cards. Se não apontar, vai inventar 38 horas no fim — e a diferença entre
os cards e a ficha fica visível.

### Qual é a meta

**38 horas por integrante** — a ficha é de *Atividades Autônomas*, individual. Com cinco
integrantes, isso significa cerca de 190 horas de cards ao longo do projeto.

> Confirme esse entendimento com o orientador na próxima reunião. Se as 38 horas forem
> do grupo e não de cada um, a meta individual cai para cerca de 8 horas e o
> planejamento muda bastante.

### Como conferir o seu total

Pelo navegador: no quadro, abra o menu da view → **Group by** → *Assignee*. O GitHub
mostra o subtotal de **Tempo Gasto (h)** de cada pessoa no cabeçalho do grupo.

Pelo terminal, com o [GitHub CLI](https://cli.github.com):

```bash
gh project item-list 1 --owner GabrieelCostaa --limit 100 --format json \
  | python3 -c "import json,sys,collections; d=json.load(sys.stdin); t=collections.Counter(); [t.update({(','.join(i.get('assignees',[])) or '(sem responsável)'): i.get('tempo Gasto (h)') or 0}) for i in d['items']]; [print(f'{k:<24} {v:>6.2f} h') for k,v in t.most_common()]"
```

### O que fazer se faltar muito para 38 h

Não invente horas nos cards existentes. Provavelmente falta **card**, não hora: estudo
da tecnologia, reuniões do grupo, testes, correção de defeitos, revisão de código dos
colegas e preparação da apresentação para a banca são atividades reais que quase sempre
ficam fora do quadro. Crie o card e aponte o tempo de verdade.

## Exemplo de card bem preenchido

```
Título:      Desenvolver Dashboard em HTML/CSS
Assignee:    @GabrieelCostaa
Status:      Concluído
Etapa:       Reunião 2
Categoria:   Frontend
Tempo Gasto: 4.5
Observações: Estrutura HTML e cards de indicadores levaram 3h. Mais 1h ajustando
             a grade responsiva em telas menores que 640px e 0.5h revisando o
             contraste dos badges. Branch feature/tela-dashboard-gabriel, PR #12.
```

Observe: o campo Observações explica **em que** as horas foram gastas. É isso que
diferencia um apontamento real de um número colocado às pressas.
