# Arquitetura — PI-II-TIME-29

Sistema de Acompanhamento de Demandas de Desenvolvimento.
Este documento explica **como o sistema está organizado e por quê**. O que o sistema
deve fazer está em [`escopo/Documento_Escopo_PI_II.pdf`](escopo/Documento_Escopo_PI_II.pdf).

## Visão geral

Três partes independentes, conforme os requisitos de ambiente do escopo (seção 3):

```
  Navegador                    API                       Banco
┌───────────────┐        ┌──────────────────┐      ┌──────────────┐
│  HTML/CSS/JS  │  HTTP  │ Node 22 LTS      │ SQL  │  Oracle 23   │
│  (frontend/)  │ ─────► │ TypeScript       │ ───► │ (Docker)     │
│               │  JSON  │ Express          │      │              │
└───────────────┘        └────────┬─────────┘      └──────────────┘
                                  │ HTTPS
                                  ▼
                         ┌──────────────────┐
                         │  BrasilAPI       │  feriados nacionais
                         │  (API externa)   │  escopo 2.2.5
                         └──────────────────┘
```

O frontend é estático: nenhum build, nenhum framework. O backend é a única parte que
fala com o banco. A API externa de feriados é consultada apenas pelo backend — nunca
pelo navegador — para que a regra do prazo não possa ser burlada pelo cliente.

## Camadas do backend

Uma requisição atravessa sempre a mesma sequência:

```
rota → middleware → controller → service → repository → Oracle
```

| Camada | Responsabilidade | O que NÃO pode fazer |
|---|---|---|
| `routes/` | declarar caminhos e encadear middlewares | conter lógica |
| `middlewares/` | autenticar, autorizar, validar entrada, tratar erro | acessar o banco |
| `controllers/` | traduzir HTTP ↔ domínio | conter regra de negócio ou SQL |
| `services/` | **as regras do escopo** | conhecer `Request`/`Response` |
| `repositories/` | **todo o SQL** | decidir se uma operação é permitida |
| `domain/` | enums, tipos, máquina de estados, permissões | depender de qualquer camada acima |

A dependência aponta sempre para baixo. `domain/` não importa nada de fora dele — é
por isso que as regras podem ser lidas e conferidas contra o escopo sem abrir o resto
do sistema.

## As três decisões que sustentam o projeto

### 1. As regras do escopo moram em `domain/`, e só ali

Duas regras aparecem em quase toda operação do sistema: *quem pode fazer isso?* e
*essa mudança de status é válida?*. Se cada rota respondesse por conta própria, um
esquecimento em um único endpoint quebraria o requisito sem ninguém notar.

- [`domain/transicoes.ts`](../backend/src/domain/transicoes.ts) — a máquina de estados
  da seção 2.2.4, incluindo as duas proibições explícitas do documento: não concluir
  direto de *Em andamento*, e não voltar de *Em andamento* para *Aberta*.
- [`domain/permissoes.ts`](../backend/src/domain/permissoes.ts) — a matriz dos três
  perfis das seções 2.1.1 a 2.1.3.

Os arquivos citam a seção do escopo em comentário. Ao alterar uma regra, altere aqui.

### 2. Alteração de demanda e histórico gravam na mesma transação

O escopo (2.2.7) exige que o histórico registre **automaticamente** toda alteração
relevante e que ele **nunca seja apagado**. Se a demanda fosse atualizada e o
histórico gravado em operações separadas, uma falha no meio deixaria o registro
incompleto — exatamente o que o requisito quer evitar.

Por isso toda escrita passa por `emTransacao()`, de
[`config/database.ts`](../backend/src/config/database.ts): ou a demanda muda **e** o
histórico é gravado, ou nada acontece.

### 3. Não existe DELETE em lugar nenhum

O escopo (2.2.8) proíbe a exclusão física de demandas: *"quando uma demanda não for
mais necessária, ela deverá ter seu status alterado para Cancelada"*.

A proibição é estrutural, não uma convenção: não há rota `DELETE` na API, não há
função de exclusão nos repositórios, e `api.js` no frontend não expõe `api.delete`.
Cancelar é uma transição de status como qualquer outra — e fica registrada no
histórico.

## O banco é Oracle (e por que isso mudou no meio do projeto)

O escopo (seção 3) aceita **MySQL ou Oracle**, e o projeto nasceu em MySQL 8. Em
**17/11/2026** a orientação confirmou que a entrega precisa ser em **Oracle**, e o banco
foi migrado por inteiro — schema, carga inicial, driver e os sete repositórios.

Quem olhar o histórico do Git vai ver uma migração de banco perto do fim do projeto;
foi este o motivo.

Três decisões da migração que vale conhecer:

### Thin mode: ninguém instala Oracle Client

O `node-oracledb` 26 roda em *Thin mode*, em JavaScript puro. **Não é preciso instalar o
Oracle Instant Client** em nenhuma máquina da equipe nem no CI — o que costuma ser a
parte mais penosa de trabalhar com Oracle.

A imagem `gvenzl/oracle-free:23-slim` tem build nativo `linux/arm64`, então roda sem
emulação nos Macs com Apple Silicon.

### As chaves das linhas são convertidas num ponto único

O Oracle devolve os nomes de coluna em **MAIÚSCULAS**: `criado_em` chega como
`CRIADO_EM`. [`config/database.ts`](../backend/src/config/database.ts) converte para
`criadoEm` antes de a linha chegar ao repositório.

Isso é mais que conveniência. Se cada repositório fizesse o seu mapeamento,
um esquecimento deixaria `linha.criadoEm` como `undefined` e o campo sumiria da resposta
da API **sem erro nenhum** — a falha aparece só quando alguém olha a tela. Converter num
lugar só elimina essa classe inteira de defeito.

### Datas e horários

As colunas usam `DEFAULT LOCALTIMESTAMP`, que respeita o fuso da sessão, e a API fixa
`-03:00` ao abrir cada conexão. O container roda em UTC: sem isso, um comentário feito às
10h seria gravado como 13h, e a hora do comentário é exigência do escopo (2.2.6).

Na leitura, `DATE` e `TIMESTAMP` voltam como texto (`2026-12-10` e
`2026-12-10 14:30:00`), no formato que o [`API.md`](API.md) publica.

## API externa de feriados

[`integrations/feriadosApi.ts`](../backend/src/integrations/feriadosApi.ts) consulta a
[BrasilAPI](https://brasilapi.com.br/docs#tag/Feriados-Nacionais) e recusa prazos de
finalização que caiam em feriado nacional (escopo 2.2.5).

Duas decisões de implementação:

- **Cache em memória por ano.** A lista de feriados de um ano não muda; consultar a
  API a cada cadastro deixaria o sistema lento e dependente da rede sem necessidade.
- **Se a API estiver fora do ar, o prazo é recusado** com HTTP 400 e uma mensagem
  pedindo para tentar novamente — em vez de gravar sem verificar. O escopo trata a
  checagem como obrigatória; gravar "no escuro" descumpriria o requisito em silêncio.
  Como o prazo é opcional, a demanda ainda pode ser criada sem ele e ter o prazo
  definido depois.

## Autenticação e autorização

Login por e-mail e senha; a senha é guardada com hash **bcrypt**, nunca em texto puro.
O backend devolve um **JWT** que o frontend armazena e reenvia no cabeçalho
`Authorization: Bearer <token>`.

O token carrega `id`, `nome` e `perfil`. Autenticar (*quem é você*) e autorizar
(*o que você pode*) são middlewares separados:
[`autenticacao.ts`](../backend/src/middlewares/autenticacao.ts) e
[`autorizacao.ts`](../backend/src/middlewares/autorizacao.ts).

Além do perfil, há o recorte por projeto: Líder e Membro só enxergam os projetos aos
quais estão vinculados (tabela `projeto_membros`); o Administrador enxerga tudo.

## Tratamento de erros

Os services sinalizam falha lançando os erros de
[`utils/erros.ts`](../backend/src/utils/erros.ts), que já carregam o código HTTP:

| Erro | HTTP | Quando ocorre |
|---|---|---|
| `ErroValidacao` | 400 | dado inválido (ex.: prazo em feriado nacional) |
| `ErroAutenticacao` | 401 | token ausente, inválido ou expirado |
| `ErroPermissao` | 403 | o perfil não permite a ação |
| `ErroNaoEncontrado` | 404 | demanda, projeto ou usuário inexistente |
| `ErroConflito` | 409 | transição de status inválida |

O middleware `tratadorErros` converte todos no mesmo formato — `{ "erro": "..." }` —
e é o único ponto do sistema que monta resposta de erro. Erros inesperados viram 500
com mensagem genérica: detalhes internos vão para o console, não para o cliente.

## Estrutura de pastas

```
PI-II-TIME-29/
├── backend/src/
│   ├── config/         env e pool de conexão
│   ├── domain/         enums, tipos, transições, permissões
│   ├── middlewares/    autenticação, autorização, validação, erros
│   ├── integrations/   API externa de feriados
│   ├── repositories/   SQL
│   ├── services/       regras de negócio
│   ├── controllers/    HTTP
│   ├── routes/         montagem das rotas
│   ├── utils/          erros de aplicação
│   ├── app.ts          monta o Express
│   └── server.ts       sobe o servidor
├── frontend/           as cinco telas + assets compartilhados
├── database/           schema.sql e seed.sql
└── docs/               esta documentação
```

## Documentos relacionados

- [MODELO-DADOS.md](MODELO-DADOS.md) — tabelas e dicionário de dados
- [API.md](API.md) — contrato REST completo
- [PADRAO-VISUAL.md](PADRAO-VISUAL.md) — o padrão visual do grupo
- [GIT-WORKFLOW.md](GIT-WORKFLOW.md) — branches, commits e autoria
- [APONTAMENTO-ESFORCO.md](APONTAMENTO-ESFORCO.md) — registro de horas no GitHub Projects
