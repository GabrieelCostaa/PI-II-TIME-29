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
| 403 | o perfil não permite a ação, ou o recurso é de um projeto ao qual o usuário não está vinculado |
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

**401** — e-mail ou senha inválidos.

---

## Projetos e usuários

Cadastrados previamente no banco (escopo 2.1), por isso só há leitura.

### `GET /projetos`
Administrador recebe todos; Líder e Membro, apenas os projetos aos quais estão vinculados.

### `GET /projetos/:id/membros`
Quem está vinculado ao projeto — as pessoas que podem ser responsáveis por uma demanda
dele. É a lista que as telas usam no seletor de responsável.

```json
[
  { "id": 2, "nome": "Bruno Líder", "perfil": "LIDER_PROJETO" },
  { "id": 4, "nome": "Diego Membro", "perfil": "MEMBRO_EQUIPE" }
]
```

**403** para Líder e Membro que não participam do projeto.

### `GET /usuarios`
Apenas Administrador (`VISUALIZAR_TODOS_USUARIOS`). Lista todos os usuários, sem a senha.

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

O status **não** é aceito no corpo: toda demanda nasce `ABERTA` (2.2.3).
`responsavelId` pode ser `null` (2.2.5); quando informado, precisa ser de alguém
vinculado ao projeto (**400** se não for). `prazoFinalizacao` no passado ou em feriado
nacional falha com **400**.

**201** — a demanda criada. Um registro `CRIACAO` é gravado no histórico.

### `GET /demandas/:id`
Detalhes completos da demanda — o mesmo formato devolvido por todas as rotas abaixo que
alteram a demanda.

```json
{
  "id": 1,
  "projetoId": 1,
  "projetoNome": "Portal do Aluno",
  "titulo": "Corrigir erro ao exportar histórico em PDF",
  "descricao": "O botão de exportar retorna erro 500...",
  "tipo": "DEFEITO",
  "prioridade": "CRITICA",
  "status": "ABERTA",
  "responsavelId": 4,
  "responsavelNome": "Diego Membro",
  "criadoPorId": 2,
  "prazoFinalizacao": "2026-09-04",
  "criadoEm": "2026-09-22 14:47:25",
  "atualizadoEm": "2026-09-22 14:47:25"
}
```

**404** se a demanda não existe; **403** se é de um projeto ao qual o usuário não está
vinculado.

### `PUT /demandas/:id`
Edita título, descrição, tipo e prazo. Perfis: Administrador, Líder. Só os campos
enviados são alterados, e cada campo alterado gera um registro no histórico. O prazo
passa pelas mesmas validações do cadastro (data passada, feriado nacional).

```json
{ "titulo": "Corrigir exportação do histórico em PDF", "prazoFinalizacao": "2026-12-14" }
```

### `PATCH /demandas/:id/status`

```json
{ "status": "EM_REVISAO" }
```

Valida a transição em `domain/transicoes.ts` **e** a permissão do perfil. O Membro da
Equipe só executa `ABERTA → EM_ANDAMENTO` e `EM_ANDAMENTO → EM_REVISAO`, e apenas em
demanda atribuída a ele.

**409** quando a transição não existe:
```json
{ "erro": "A demanda precisa passar por Em revisão antes de ser concluída." }
```

### `PATCH /demandas/:id/responsavel`
```json
{ "responsavelId": 4 }
```
Perfis: Administrador, Líder. `null` remove o responsável. O responsável precisa estar
vinculado ao projeto da demanda (**400** se não estiver) — senão a pessoa não enxergaria
a demanda atribuída a ela.

### `PATCH /demandas/:id/prioridade`
```json
{ "prioridade": "CRITICA" }
```
Perfis: Administrador, Líder.

### `POST /demandas/:id/cancelar`
Perfis: Administrador, Líder. Muda o status para `CANCELADA` e grava um registro
`CANCELAMENTO` no histórico. **409** se a demanda já estiver concluída.

Substitui o que em outros sistemas seria um `DELETE`.

---

## Comentários (2.2.6)

### `GET /demandas/:id/comentarios`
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
Todos os perfis podem comentar. Data e hora são registradas automaticamente.
Comentários não podem ser editados nem excluídos.

---

## Histórico (2.2.7)

### `GET /demandas/:id/historico`
Ordem cronológica decrescente. Somente leitura — não há rota de escrita ou remoção;
os registros são gravados pelos services, na mesma transação da alteração.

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
    "criadoEm": "2026-08-24 16:05:00"
  }
]
```

`campo` é um de: `CRIACAO`, `STATUS`, `RESPONSAVEL`, `PRIORIDADE`, `PRAZO_FINALIZACAO`,
`TIPO`, `TITULO`, `DESCRICAO`, `CANCELAMENTO`.

O frontend monta a frase a partir desses campos: *"Bruno Líder — Alterou a prioridade de
Alta para Crítica."*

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
Informa se a data é feriado nacional, consultando a API externa.

```json
{ "data": "2026-09-07", "ehFeriado": true, "nome": "Independência do Brasil" }
```

Em dia comum: `{ "data": "2026-09-08", "ehFeriado": false }`. **400** se a data não
estiver no formato `AAAA-MM-DD`.

A validação definitiva continua no backend, em `POST /demandas` e `PUT /demandas/:id`:
esta rota é conveniência de interface, não a garantia da regra.
