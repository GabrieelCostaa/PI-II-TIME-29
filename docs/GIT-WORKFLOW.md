# Fluxo de trabalho no Git — PI-II-TIME-29

Este documento existe porque **a nota depende disso**. O escopo (4.2) avalia
individualmente a produção de código e a autoria pelo GitHub, e a Reunião 2 (item 5)
exige que cada integrante demonstre a própria contribuição.

> ⚠️ Escopo 4.2: *"Se algum membro da equipe não estiver entre os membros do projeto
> no GitHub desde o início do projeto, será automaticamente reprovado."*
> Confirme que você aparece em **Settings → Collaborators** do repositório.

## Branches

```
main                       versão estável — só recebe merge via Pull Request
 ├── feature/tela-login-gabriel
 ├── feature/tela-listagem-henrique
 └── feature/api-demandas-<seu-nome>
```

> **Como foi na prática.** Até as telas da Reunião 2, o trabalho passava pela branch
> `develop` antes da `main`. A partir da Reunião 3, cada branch de funcionalidade
> passou a abrir o Pull Request direto para a `main`, com o CI verificando a
> compilação e o banco antes do merge — um degrau a menos, com a mesma garantia de
> "integrar somente após verificação" (escopo 4.2). A `develop` ficou como registro
> dessa primeira fase.

Nomeação: `feature/<assunto>-<seu-primeiro-nome>`. O nome no final deixa a autoria
visível já na lista de branches — que é um dos itens a apresentar na Reunião 2.

```bash
git checkout main
git pull origin main
git checkout -b feature/tela-dashboard-gabriel
```

Ao terminar, abra um Pull Request de `feature/...` para a `main`.

## Commits

Mensagens em português, no imperativo, dizendo **o que mudou** — não "ajustes" nem
"update". O escopo (4.2) e a Reunião 2 (item 5) pedem mensagens que identifiquem
claramente o que foi desenvolvido ou alterado.

```bash
git commit -m "Criar estrutura HTML da tela de Dashboard"
git commit -m "Adicionar cards de indicadores por status no Dashboard"
git commit -m "Corrigir alinhamento da tabela de demandas em telas estreitas"
```

Referencie a issue quando houver: `git commit -m "Criar tela de Login (#1)"`.

**Faça commits ao longo do trabalho, não um só no final.** Um commit único véspera da
reunião não demonstra participação — demonstra o contrário.

**Nunca commite pelo colega.** Cada um usa a própria conta. Se precisarem programar
juntos, use `Co-authored-by:` na mensagem para que os dois apareçam no histórico.

## Autoria nos arquivos (escopo 4.5)

> *"Cada arquivo sem comentários ou sem identificação do autor, todos os integrantes
> sofrerão desconto de 1.0 ponto na nota final."*

Todo artefato — HTML, CSS, TypeScript, JavaScript, SQL — leva no topo:

**HTML**
```html
<!-- PI-II-TIME-29 - Projeto Integrador II
     Arquivo: frontend/dashboard.html
     Autor: Gabriel Costa (@GabrieelCostaa)
     Descrição: Tela inicial com o resumo das demandas cadastradas (escopo 2.4).
-->
```

**CSS, TypeScript e JavaScript**
```js
/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/demandaService.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Regras de negócio das demandas.
 */
```

**SQL**
```sql
-- PI-II-TIME-29 - Projeto Integrador II
-- Arquivo: database/schema.sql
-- Autor: Gabriel Costa (@GabrieelCostaa)
-- Descrição: Estrutura do banco de dados.
```

Além do cabeçalho, o escopo exige **comentários explicativos no código**. Comente o
*porquê* das decisões, não o óbvio: `// soma 1 ao contador` não ajuda ninguém.

Um arquivo tem **um autor exclusivo**. Se você precisar mexer no arquivo de outra
pessoa, prefira avisá-la; se a alteração for realmente sua, some seu nome ao cabeçalho.

## Pull Requests

Todo PR precisa de revisão de pelo menos um colega antes do merge. Use o template do
repositório — ele já pede o vínculo com o card do GitHub Projects e o tempo gasto.

Revisar o código do colega também conta como esforço: aponte essas horas no card.

## Antes de cada reunião de orientação

O escopo (4.7) desconta nota de quem comparece sem apresentar o que fez. Confira:

- [ ] Meus commits estão publicados no GitHub (`git push`).
- [ ] Minha branch aparece em **Branches** no repositório.
- [ ] Meu card no Projects está no status correto.
- [ ] O campo **Tempo Gasto** do card está preenchido, no formato `0h30`.
- [ ] Consigo abrir a minha tela no navegador e explicar o que fiz.

## Entrega final

O escopo (4.3) exige uma tag chamada exatamente `1.0.0-final` — **-1.0 ponto para
todos se não existir**:

```bash
git checkout main
git pull origin main
git tag -a 1.0.0-final -m "Entrega final do Projeto Integrador II - TIME 29"
git push origin 1.0.0-final
```

Confira depois em **Releases/Tags** no GitHub que a tag realmente apareceu.
