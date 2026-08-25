# Modelo de dados — PI-II-TIME-29

SGBD: **MySQL 8.0** (escopo, seção 3). DDL em
[`database/schema.sql`](../database/schema.sql); carga inicial em
[`database/seed.sql`](../database/seed.sql).

## Diagrama entidade-relacionamento

```mermaid
erDiagram
    usuarios ||--o{ projeto_membros   : "participa de"
    projetos ||--o{ projeto_membros   : "tem como membro"
    projetos ||--o{ demandas          : "possui"
    usuarios ||--o{ demandas          : "é responsável por"
    usuarios ||--o{ demandas          : "criou"
    demandas ||--o{ comentarios       : "recebe"
    usuarios ||--o{ comentarios       : "escreve"
    demandas ||--o{ historico_demanda : "registra"
    usuarios ||--o{ historico_demanda : "realizou"

    usuarios {
        int      id PK
        varchar  nome
        varchar  email UK
        varchar  senha_hash
        enum     perfil
        boolean  ativo
        datetime criado_em
    }
    projetos {
        int      id PK
        varchar  nome
        text     descricao
        boolean  ativo
        datetime criado_em
    }
    projeto_membros {
        int projeto_id PK,FK
        int usuario_id PK,FK
    }
    demandas {
        int      id PK
        int      projeto_id FK
        varchar  titulo
        text     descricao
        enum     tipo
        enum     prioridade
        enum     status
        int      responsavel_id FK "nulo"
        int      criado_por_id FK
        date     prazo_finalizacao "nulo"
        datetime criado_em
        datetime atualizado_em
    }
    comentarios {
        int      id PK
        int      demanda_id FK
        int      usuario_id FK
        text     texto
        datetime criado_em
    }
    historico_demanda {
        int      id PK
        int      demanda_id FK
        int      usuario_id FK
        enum     campo
        varchar  valor_anterior
        varchar  valor_novo
        datetime criado_em
    }
```

## Tabelas

### `usuarios`
Os três perfis do escopo (2.1). O documento permite que usuários sejam previamente
inseridos no banco, por isso não há tela de cadastro de usuário.

`perfil` ∈ `ADMINISTRADOR` · `LIDER_PROJETO` · `MEMBRO_EQUIPE`

### `projetos`
Cada projeto possui diversas demandas. Também previamente cadastrados.

### `projeto_membros`
Chave primária composta (`projeto_id`, `usuario_id`). É esta tabela que responde
*"quais projetos este usuário enxerga?"* — a base das permissões do Líder de Projeto
e do Membro da Equipe (2.1.2 e 2.1.3).

### `demandas`
Entidade principal (2.2). Campos exigidos pela seção 2.2.5.

| Coluna | Observação |
|---|---|
| `projeto_id` | **NOT NULL** — toda demanda é obrigatoriamente vinculada a um projeto |
| `tipo` | `TAREFA` · `DEFEITO` · `MELHORIA` · `DOCUMENTACAO` (2.2.1) |
| `prioridade` | `BAIXA` · `MEDIA` · `ALTA` · `CRITICA` (2.2.2) |
| `status` | `ABERTA` · `EM_ANDAMENTO` · `EM_REVISAO` · `CONCLUIDA` · `CANCELADA`, com `DEFAULT 'ABERTA'` (2.2.3) |
| `responsavel_id` | **anulável de propósito** — 2.2.5 permite atribuir depois |
| `prazo_finalizacao` | anulável; validado contra feriados nacionais pela API externa |
| `criado_em` | `DEFAULT CURRENT_TIMESTAMP` — preenchido pelo banco |
| `atualizado_em` | `ON UPDATE CURRENT_TIMESTAMP` — atualizado pelo banco |

As duas últimas colunas são preenchidas pelo próprio MySQL: o escopo exige que sejam
registradas *automaticamente*, e deixar isso a cargo do banco elimina a chance de um
caminho de código esquecer de fazê-lo.

**Índices.** Um índice para cada critério de filtro da seção 2.3, mais um índice
`FULLTEXT` em (`titulo`, `descricao`) para a busca textual.

### `comentarios`
Seção 2.2.6. Todo comentário é obrigatoriamente vinculado a uma demanda **e** a um
usuário, e armazena obrigatoriamente data e horário — daí as duas chaves estrangeiras
`NOT NULL` e o `criado_em` com valor padrão.

### `historico_demanda`
Seção 2.2.7. **Tabela somente-inserção.**

O escopo determina que *"o histórico de alterações não deverá ser apagado, mesmo que
a demanda seja cancelada"*. O sistema respeita isso por construção: não existe rota,
service ou função de repositório que remova ou altere linhas desta tabela.

Formato de registro: `campo`, `valor_anterior`, `valor_novo` e `usuario_id`. Guardar
o par anterior/novo permite montar a frase do exemplo do escopo — *"João alterou o
status da demanda de Aberta para Em andamento"* — sem que o banco precise armazenar
texto pronto.

`campo` ∈ `STATUS` · `RESPONSAVEL` · `PRIORIDADE` · `PRAZO_FINALIZACAO` · `TIPO` ·
`TITULO` · `DESCRICAO` · `CANCELAMENTO` · `CRIACAO`

## Ciclo de vida da demanda (2.2.4)

```mermaid
stateDiagram-v2
    [*] --> ABERTA : criação
    ABERTA --> EM_ANDAMENTO
    EM_ANDAMENTO --> EM_REVISAO
    EM_REVISAO --> CONCLUIDA
    EM_REVISAO --> EM_ANDAMENTO
    ABERTA --> CANCELADA
    EM_ANDAMENTO --> CANCELADA
    EM_REVISAO --> CANCELADA
    CONCLUIDA --> [*]
    CANCELADA --> [*]
```

Proibições explícitas do escopo, ausentes do diagrama porque não existem:

- `EM_ANDAMENTO → CONCLUIDA` — é obrigatório passar por *Em revisão*.
- `EM_ANDAMENTO → ABERTA` — a demanda não retrocede.
- `CONCLUIDA → CANCELADA` — o cancelamento só vale enquanto não estiver concluída.

O **Membro da Equipe** executa apenas `ABERTA → EM_ANDAMENTO` e
`EM_ANDAMENTO → EM_REVISAO`. As demais cabem ao Líder ou ao Administrador.

Estas regras estão codificadas em
[`backend/src/domain/transicoes.ts`](../backend/src/domain/transicoes.ts) — o banco
não as valida, porque uma transição depende de quem a executa.

## Dados de teste

`seed.sql` cria 5 usuários, 2 projetos e 12 demandas cobrindo todos os tipos,
prioridades e status — inclusive demandas sem responsável e demandas próximas do
prazo, para que o Dashboard (2.4) tenha números reais para exibir.

Senha de todos os usuários de teste: **`senha123`**

| E-mail | Perfil | Projetos |
|---|---|---|
| `admin@time29.com` | Administrador | todos |
| `lider@time29.com` | Líder de Projeto | Portal do Aluno |
| `carla@time29.com` | Líder de Projeto | Aplicativo de Vendas |
| `diego@time29.com` | Membro da Equipe | Portal do Aluno |
| `elisa@time29.com` | Membro da Equipe | Aplicativo de Vendas |
