# Contrato da API — PI-II-TIME-29

Base: `http://localhost:3000/api` · Formato: JSON · Autenticação: `Authorization: Bearer <token>`

Todas as rotas exigem token, exceto `POST /auth/login` e `GET /health`.

> **Não existe nenhuma rota `DELETE`.** O escopo (2.2.8) proíbe a exclusão física de
> demandas — cancelar é uma mudança de status.

## Formato dos erros

Toda falha devolve o mesmo formato:

```json
{ "erro": "A demanda precisa passar por Em revisão antes de ser concluída." }
```

| HTTP | Significado |
|---|---|
| 400 | dado inválido (ex.: prazo em feriado nacional) |
| 401 | token ausente, inválido ou expirado |
| 403 | o perfil não permite a ação |
| 404 | recurso inexistente |
| 409 | conflito com o estado atual (transição inválida) |

---

## Health check

### `GET /health`
Confirma que a API subiu e que o MySQL responde. Sem autenticação.

```json
{ "api": "ok", "banco": "ok" }
```

---

## Autenticação

### `POST /auth/login`

```json
{ "email": "admin@time29.com", "senha": "senha123" }
```

**200**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "usuario": { "id": 1, "nome": "Ana Administradora", "perfil": "ADMINISTRADOR" }
}
```

**401** — e-mail ou senha inválidos. A mensagem é a mesma para e-mail inexistente,
senha errada e usuário inativo, para não revelar quais e-mails estão cadastrados.
O e-mail não diferencia maiúsculas de minúsculas.

---

## Projetos e usuários

Cadastrados previamente no banco (escopo 2.1), por isso só há leitura.

### `GET /projetos`
Administrador recebe todos; Líder e Membro, apenas os projetos aos quais estão vinculados.

### `GET /projetos/:id/membros`
Integrantes vinculados ao projeto — os únicos que podem ser **responsáveis** por uma
demanda dele. Alimenta o seletor de responsável da tela de cadastro, que recarrega a
lista a cada troca de projeto.

```json
[
  { "id": 2, "nome": "Bruno Líder", "perfil": "LIDER_PROJETO" },
  { "id": 4, "nome": "Diego Membro", "perfil": "MEMBRO_EQUIPE" }
]
```

Qualquer perfil pode consultar, desde que enxergue o projeto. Projeto de outra equipe
responde **404**, igual a um projeto inexistente — responder 403 revelaria que ele existe.

### `GET /usuarios`
Apenas Administrador (`VISUALIZAR_TODOS_USUARIOS`, escopo 2.1.1). O hash da senha
nunca é devolvido. Para escolher o responsável de uma demanda, use
`GET /projetos/:id/membros`, que também atende o Líder de Projeto.

---

## Demandas

### `GET /demandas`
Listagem com filtros, busca e ordenação (escopo 2.3 e 2.2.9).

| Parâmetro | Valores |
|---|---|
| `status` | `ABERTA` `EM_ANDAMENTO` `EM_REVISAO` `CONCLUIDA` `CANCELADA` |
| `prioridade` | `BAIXA` `MEDIA` `ALTA` `CRITICA` |
| `tipo` | `TAREFA` `DEFEITO` `MELHORIA` `DOCUMENTACAO` |
| `responsavelId` | id do usuário |
| `projetoId` | id do projeto |
| `q` | busca textual em título ou descrição |
| `ordenarPor` | `prioridade` `criadoEm` `prazoFinalizacao` `status` |
| `ordem` | `asc` `desc` (padrão `desc`) |
| `pagina` / `tamanhoPagina` | paginação (padrão 1 / 20) |

`GET /demandas?status=ABERTA&prioridade=CRITICA&ordenarPor=prazoFinalizacao&ordem=asc`

**200**
```json
{
  "total": 4,
  "pagina": 1,
  "itens": [
    {
      "id": 1,
      "titulo": "Corrigir erro ao exportar histórico em PDF",
      "tipo": "DEFEITO",
      "prioridade": "CRITICA",
      "status": "ABERTA",
      "projetoId": 1,
      "projetoNome": "Portal do Aluno",
      "responsavelId": 4,
      "responsavelNome": "Diego Membro",
      "prazoFinalizacao": "2026-09-04",
      "criadoEm": "2026-08-20 09:14:00",
      "atualizadoEm": "2026-08-24 16:05:00"
    }
  ]
}
```

### `POST /demandas`
Perfis: Administrador, Líder.

```json
{
  "projetoId": 1,
  "titulo": "Validar CNPJ do cliente no cadastro",
  "descricao": "Impedir o envio do pedido quando o CNPJ for inválido.",
  "tipo": "TAREFA",
  "prioridade": "MEDIA",
  "responsavelId": null,
  "prazoFinalizacao": "2026-09-30"
}
```

O status **não** é aceito no corpo: toda demanda nasce `ABERTA` (2.2.3) — enviá-lo
responde **400**. `prioridade` é opcional (padrão `MEDIA`). `responsavelId` pode ser
`null` (2.2.5); se informado, precisa ser **integrante do projeto** (ver
`GET /projetos/:id/membros`), senão **400**. Se `prazoFinalizacao` cair em feriado
nacional, a requisição falha com **400** e a mensagem cita o feriado.

O Líder só cria demandas nos projetos aos quais está vinculado: outro projeto responde
**404**.

**201** — a demanda criada, com o cabeçalho `Location: /api/demandas/:id`. Um registro
`CRIACAO` é gravado no histórico.

### `GET /demandas/:id`
Detalhes completos da demanda, com os nomes já resolvidos:

```json
{
  "id": 1,
  "projetoId": 1,
  "projetoNome": "Portal do Aluno",
  "titulo": "Corrigir erro ao exportar histórico em PDF",
  "descricao": "O botão de exportar retorna erro 500 ...",
  "tipo": "DEFEITO",
  "prioridade": "CRITICA",
  "status": "ABERTA",
  "responsavelId": 4,
  "responsavelNome": "Diego Membro",
  "criadoPorId": 2,
  "criadoPorNome": "Bruno Líder",
  "prazoFinalizacao": "2026-09-04",
  "criadoEm": "2026-08-20 09:14:00",
  "atualizadoEm": "2026-08-24 16:05:00"
}
```

Demanda de um projeto que o usuário não enxerga responde **404**, igual a uma
inexistente.

### `PUT /demandas/:id`
Edita **título, descrição, tipo e prazo**. Perfis: Administrador, Líder. Campos
ausentes não mudam; `null` apaga a descrição ou o prazo. Cada campo que realmente mudar
gera um registro no histórico — reenviar o valor atual não grava nada.

O prazo só é conferido na API de feriados **se mudar**: corrigir o título não pode
falhar porque a BrasilAPI está fora do ar.

`status`, `prioridade` e `responsavelId` têm rota própria e são recusados aqui com
**400**, indicando a rota certa. `projetoId` também é recusado: uma demanda não muda de
projeto.

### `PATCH /demandas/:id/status`

```json
{ "status": "EM_REVISAO" }
```

Valida a transição em `domain/transicoes.ts` **e** a permissão do perfil. O Membro da
Equipe só executa `ABERTA → EM_ANDAMENTO` e `EM_ANDAMENTO → EM_REVISAO`, e apenas em
demanda atribuída a ele.

**409** quando a transição não existe (inclusive para o status atual):
```json
{ "erro": "A demanda precisa passar por Em revisão antes de ser concluída." }
```

**403** quando a transição existe, mas o perfil não pode executá-la:
```json
{ "erro": "Membro da Equipe não pode mover a demanda de Em revisão para Concluída." }
```

`"status": "CANCELADA"` também é aceito e tem o mesmo efeito de `POST /cancelar`.

### `PATCH /demandas/:id/responsavel`
```json
{ "responsavelId": 4 }
```
Perfis: Administrador, Líder. `null` remove o responsável. O novo responsável precisa ser
integrante do projeto da demanda (**400**). O histórico guarda o **nome** de quem saiu e
de quem entrou.

### `PATCH /demandas/:id/prioridade`
```json
{ "prioridade": "CRITICA" }
```
Perfis: Administrador, Líder.

### `POST /demandas/:id/cancelar`
Perfis: Administrador, Líder. Muda o status para `CANCELADA` e grava um registro
`CANCELAMENTO` no histórico. **409** se a demanda já estiver concluída.

Substitui o que em outros sistemas seria um `DELETE`.

### Demandas encerradas

Demandas **concluídas** ou **canceladas** são somente leitura: editar, trocar prioridade
ou responsável responde **409**. Elas continuam aceitando comentários.

---

## Comentários (2.2.6)

Todo comentário é vinculado a uma demanda e a um usuário, e guarda a data e o horário
em que foi registrado — preenchidos pelo banco, no fuso de Brasília, nunca pelo cliente.

### `GET /demandas/:id/comentarios`
Em ordem cronológica, como uma conversa: o mais antigo primeiro.

```json
[
  {
    "id": 1,
    "usuarioId": 4,
    "usuarioNome": "Diego Membro",
    "texto": "Consegui reproduzir o erro em homologação.",
    "criadoEm": "2026-08-24 14:30:00"
  }
]
```

### `POST /demandas/:id/comentarios`
```json
{ "texto": "Correção enviada para revisão." }
```
**201** — o comentário criado, no mesmo formato da listagem. Texto obrigatório, até
2000 caracteres.

Todos os perfis podem comentar, inclusive o Membro em demanda que não está atribuída a
ele — desde que a demanda seja de um projeto que ele enxerga (outro projeto: **404**).
Demandas concluídas e canceladas também aceitam comentários: registrar por que a demanda
foi encerrada é um dos usos previstos no escopo. Comentários não podem ser editados nem
excluídos.

---

## Histórico (2.2.7)

### `GET /demandas/:id/historico`
Do mais recente ao mais antigo. Somente leitura — não há rota de escrita, edição ou
remoção: os registros são gravados pelo `demandaService`, na mesma transação de cada
alteração, e continuam lá mesmo depois do cancelamento.

```json
[
  {
    "id": 12,
    "demandaId": 1,
    "usuarioId": 2,
    "usuarioNome": "Bruno Líder",
    "campo": "PRIORIDADE",
    "valorAnterior": "ALTA",
    "valorNovo": "CRITICA",
    "criadoEm": "2026-08-24 16:05:00",
    "descricao": "Bruno Líder alterou a prioridade da demanda de Alta para Crítica."
  }
]
```

`descricao` já vem pronta, no formato do exemplo do escopo (2.2.7) — a tela só a exibe.
A frase é montada em `domain/historico.ts`, para que a mesma alteração seja descrita
sempre do mesmo jeito. Os campos brutos continuam na resposta para quem quiser
formatar de outra forma.

| `campo` | `valorAnterior` / `valorNovo` |
|---|---|
| `CRIACAO` | `null` / `ABERTA` |
| `STATUS`, `PRIORIDADE`, `TIPO` | chaves dos enums (`EM_ANDAMENTO`, `CRITICA`...) |
| `CANCELAMENTO` | status em que estava / `CANCELADA` |
| `RESPONSAVEL` | **nomes** de quem saiu e de quem entrou (`null` = sem responsável) |
| `PRAZO_FINALIZACAO` | datas `AAAA-MM-DD` (`null` = sem prazo) |
| `TITULO` | textos completos |
| `DESCRICAO` | até 255 caracteres, cortados com reticências |

---

## Dashboard (2.4)

### `GET /dashboard/resumo`
Todos os indicadores exigidos pelo escopo em uma única requisição.

```json
{
  "total": 12,
  "porStatus":     { "ABERTA": 4, "EM_ANDAMENTO": 3, "EM_REVISAO": 2, "CONCLUIDA": 2, "CANCELADA": 1 },
  "porPrioridade": { "CRITICA": 3, "ALTA": 3, "MEDIA": 3, "BAIXA": 3 },
  "porTipo":       { "TAREFA": 4, "DEFEITO": 3, "MELHORIA": 3, "DOCUMENTACAO": 2 },
  "criticasEmAberto": [ { "id": 1, "titulo": "...", "prazoFinalizacao": "2026-09-04" } ],
  "proximasDoPrazo":  [ { "id": 8, "titulo": "...", "prazoFinalizacao": "2026-09-02" } ]
}
```

`criticasEmAberto` = prioridade `CRITICA` e status diferente de `CONCLUIDA`/`CANCELADA`.
`proximasDoPrazo` = prazo dentro dos próximos 7 dias, mesma exclusão de status.

O recorte respeita o perfil: o Administrador vê números de todo o sistema; Líder e
Membro, apenas dos seus projetos.

---

## Feriados (2.2.5)

### `GET /feriados/verificar?data=2026-09-07`
Permite que a tela de cadastro avise sobre o feriado **antes** do envio do formulário.

```json
{ "data": "2026-09-07", "ehFeriado": true, "nome": "Independência do Brasil" }
```

A validação definitiva continua no backend, em `POST /demandas` e `PUT /demandas/:id`:
esta rota é conveniência de interface, não a garantia da regra.
