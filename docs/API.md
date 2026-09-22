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

O status **não** é aceito no corpo: toda demanda nasce `ABERTA` (2.2.3).
`responsavelId` pode ser `null` (2.2.5). Se `prazoFinalizacao` cair em feriado
nacional, a requisição falha com **400**.

**201** — a demanda criada. Um registro `CRIACAO` é gravado no histórico.

### `GET /demandas/:id`
Detalhes completos da demanda.

### `PUT /demandas/:id`
Edita título, descrição, tipo e prazo. Perfis: Administrador, Líder.
Cada campo alterado gera um registro no histórico.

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
Perfis: Administrador, Líder. `null` remove o responsável.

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
    "usuarioNome": "Bruno Líder",
    "campo": "PRIORIDADE",
    "valorAnterior": "ALTA",
    "valorNovo": "CRITICA",
    "criadoEm": "2026-08-24 16:05:00"
  }
]
```

O frontend monta a frase a partir desses campos: *"Bruno Líder alterou a prioridade da
demanda de Alta para Crítica."*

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
