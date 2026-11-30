# PI-II-TIME-29 — Sistema de Acompanhamento de Demandas de Desenvolvimento

Projeto Integrador II · Curso de Engenharia de Software · Pontifícia Universidade
Católica de Campinas · 2º semestre de 2026

Aplicação web para organizar as demandas de desenvolvimento de uma equipe de software:
tarefas, defeitos, melhorias e documentação. Cada demanda pertence a um projeto, tem
tipo, prioridade, responsável e prazo, e percorre um ciclo de vida controlado — de
*Aberta* até *Concluída* ou *Cancelada* — com comentários e histórico de alterações
preservados.

## Equipe

| Integrante | RA | GitHub | Responsabilidade (Reunião 2) |
|---|---|---|---|
| Gabriel Costa | *20123097* | [@GabrieelCostaa](https://github.com/GabrieelCostaa) | Login, Dashboard, Detalhes da Demanda |
| Henrique Monteiro | *20045324* | [@henriquevmonteiro](https://github.com/henriquevmonteiro) | Listagem de Demandas, Cadastro/Edição de Demanda |
| Murilo Joaquim | *26011052* | [@mu12348](https://github.com/mu12348) | Login, Projetos |
| Matheus Kusuki | *26007007* |[@matheuskusukii](https://github.com/matheuskusukii)| Login, projetos, Dashboard |
| Matheus Milanez | *26002584* |[@milanez8](https://github.com/milanez8)| Cadastro/Edição de Demanda |

**Professora orientadora:** Profa. Dra. Renata Arantes
([@RenataArantes](https://github.com/RenataArantes))

Documento de Visão elaborado por Prof. José Guilherme Picolo, Profa. Dra. Renata
Arantes, Prof. Dr. Luã Muriana e Profa. Dra. Silvia Cristina de Matos Soares.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js 22 LTS, TypeScript, Express |
| Banco de dados | Oracle Database Free 23 |
| API externa | [BrasilAPI](https://brasilapi.com.br) — feriados nacionais |
| Versionamento | Git, GitHub, GitHub Projects |
| IDE | Visual Studio Code / JetBrains WebStorm |

## Pré-requisitos

- [Node.js 22 LTS](https://nodejs.org) — o arquivo `.nvmrc` fixa a versão
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — para subir o Oracle
- [Git](https://git-scm.com)

## Como executar

### 1. Clonar o repositório

```bash
git clone https://github.com/GabrieelCostaa/PI-II-TIME-29.git
cd PI-II-TIME-29
```

### 2. Criar o banco de dados

O banco é o **Oracle Database Free 23**. A estrutura está em `database/schema.sql` e os
dados de teste (usuários, projetos e demandas) em `database/seed.sql`.

Com o **Docker Desktop aberto**:

```bash
docker compose up -d
```

> ⏳ **A primeira subida demora vários minutos.** O Oracle precisa criar o banco antes de
> aceitar conexões — é esperado, não travou. Acompanhe com:
>
> ```bash
> docker compose logs -f oracle
> ```
>
> Espere pela linha **`DATABASE IS READY TO USE!`**. As subidas seguintes são rápidas.

O Oracle fica na porta **1521**, com o serviço **FREEPDB1**, e os dois scripts são
aplicados sozinhos na primeira subida pelo `database/docker-init.sh`. Confira com
`docker compose ps` (deve aparecer `healthy`).

Para apagar tudo e recriar o banco do zero:

```bash
docker compose down -v && docker compose up -d
```

A imagem usada (`gvenzl/oracle-free:23-slim`) tem build nativo para **ARM64**, então roda
sem emulação nos Macs com Apple Silicon.

> **Vindo da versão em MySQL?** O `docker compose down` não conhece mais o container
> antigo, que fica rodando e ocupando a porta 3307. Remova-o uma vez:
>
> ```bash
> docker rm -f pi2_time29_mysql
> docker volume rm pi-ii-time-29_mysql_data
> ```

### 3. Configurar a conexão e iniciar a API

```bash
cd backend
nvm use                 # usa o Node 22 LTS do .nvmrc
cp .env.example .env    # configuração da API e da conexão com o banco
npm install
npm run dev
```

O `.env` já vem pronto para o banco do Docker. O que cada variável faz:

| Variável | Padrão | Para que serve |
|---|---|---|
| `PORT` | `3000` | porta em que a API escuta |
| `DB_CONNECT_STRING` | `localhost:1521/FREEPDB1` | endereço e serviço do Oracle |
| `DB_USER`, `DB_PASSWORD` | `pi2`, `pi2` | usuário criado pelo `docker-compose.yml` |
| `DB_TIMEZONE` | `-03:00` | fuso das datas e horários gravados (Brasília) |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | — , `8h` | assinatura e validade do token de login |
| `FERIADOS_API_URL` | BrasilAPI | API externa de feriados nacionais |

A API fica em `http://localhost:3000/api`.
Verifique com: `curl http://localhost:3000/api/health` → `{"api":"ok","banco":"ok"}`

> **A porta 3000 precisa estar livre**, porque é nela que as telas procuram a API
> (`frontend/assets/js/api.js`). Se a API não subir com `EADDRINUSE`, descubra quem
> está usando a porta com `lsof -i :3000` e encerre esse processo ou container.

### 4. Abrir o frontend

O frontend é estático, sem build. Com a API rodando, abra **`frontend/index.html`**
(Login) direto no navegador, ou use a extensão **Live Server** do VS Code (botão
*Go Live*), e entre com um dos usuários de teste abaixo.

| Tela | Arquivo | Como se chega |
|---|---|---|
| Login | `index.html` | ponto de entrada; as demais telas exigem login |
| Dashboard | `dashboard.html` | depois do login |
| Listagem de Demandas | `demandas.html` | menu **Demandas** |
| Cadastro/Edição de Demanda | `demanda-form.html` | menu **Nova demanda**, ou **Editar** nos detalhes |
| Detalhes da Demanda | `demanda-detalhes.html` | título da demanda na Listagem ou no Dashboard |

As telas conversam com a API em `http://localhost:3000/api` (endereço definido em
`frontend/assets/js/api.js`). Para conhecer o padrão visual do grupo, veja
`frontend/_template.html`.

## Usuários de teste

Criados por `database/seed.sql`. Senha de todos: **`senha123`**

| E-mail | Perfil | Enxerga |
|---|---|---|
| `admin@time29.com` | Administrador | todos os projetos e usuários |
| `lider@time29.com` | Líder de Projeto | Portal do Aluno |
| `carla@time29.com` | Líder de Projeto | Aplicativo de Vendas |
| `diego@time29.com` | Membro da Equipe | Portal do Aluno |
| `elisa@time29.com` | Membro da Equipe | Aplicativo de Vendas |

## Estrutura do repositório

```
PI-II-TIME-29/
├── backend/          API em Node.js + TypeScript + Express
│   └── src/
│       ├── domain/       enums, tipos, máquina de estados, permissões
│       ├── services/      regras de negócio
│       ├── repositories/  acesso ao banco (SQL)
│       ├── controllers/   camada HTTP
│       ├── routes/        montagem das rotas
│       ├── middlewares/   autenticação, autorização, validação, erros
│       ├── integrations/  API externa de feriados
│       └── config/        variáveis de ambiente e conexão
├── frontend/         as cinco telas + padrão visual compartilhado
├── database/         schema.sql e seed.sql
├── scripts/          utilitários do projeto (soma das horas apontadas)
├── docs/             documentação do projeto
└── docker-compose.yml
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [Arquitetura](docs/ARQUITETURA.md) | camadas, decisões de projeto e o porquê de cada uma |
| [Modelo de dados](docs/MODELO-DADOS.md) | diagrama ER, tabelas e ciclo de vida da demanda |
| [API](docs/API.md) | contrato REST completo |
| [Padrão visual](docs/PADRAO-VISUAL.md) | cores, tipografia e componentes do grupo |
| [Fluxo Git](docs/GIT-WORKFLOW.md) | branches, commits, autoria e tag de release |
| [Apontamento de esforço](docs/APONTAMENTO-ESFORCO.md) | como registrar as horas no GitHub Projects |
| [Reunião 2](docs/reunioes/reuniao-02.md) | registro da etapa de telas em HTML/CSS |
| [Documento de Visão](docs/escopo/Documento_Escopo_PI_II.pdf) | escopo oficial da disciplina |

## Funcionalidades

**Demandas** — cadastrar, listar, visualizar detalhes, editar, atualizar status e
cancelar. Quatro tipos (tarefa, defeito, melhoria, documentação), quatro prioridades
(baixa, média, alta, crítica) e cinco status.

**Ciclo de vida controlado** — a demanda nasce *Aberta* e só avança pelas transições
previstas. Não pode ser concluída sem passar por *Em revisão*, nem retornar de *Em
andamento* para *Aberta*.

**Sem exclusão física** — demandas não são apagadas do banco. Quando não são mais
necessárias, recebem o status *Cancelada*, preservando o registro das atividades.

**Comentários e histórico** — cada demanda registra comentários com autor, data e hora,
e um histórico automático das alterações relevantes, que nunca é apagado.

**Perfis de acesso** — Administrador, Líder de Projeto e Membro da Equipe, com
permissões distintas sobre criação, edição, atribuição de responsável, prioridade e
mudança de status.

**Filtros e busca** — filtragem por status, prioridade, tipo, responsável e projeto;
busca textual por título ou descrição; ordenação por prioridade, data de criação, prazo
ou status.

**Dashboard** — totais por status, prioridade e tipo, demandas críticas em aberto e
demandas próximas do prazo.

**Validação de prazo por API externa** — o prazo de finalização é verificado contra a
lista de feriados nacionais; datas em feriado são recusadas.

## GitHub Projects

O planejamento e o apontamento de horas ficam no quadro
**PI-II-TIME-29 — Projeto Integrador II**, na aba **Projects** deste repositório.

Cada card registra a atividade, o responsável, o status, o **tempo efetivamente gasto**
e as observações do desenvolvimento — conforme exigido pelo componente curricular.
O tempo é escrito no formato `0h30`.

Para ver quanto cada integrante já apontou e o quanto falta para as 38 horas da Ficha de
Atividades Autônomas:

```bash
./scripts/horas.sh
```

Leia [docs/APONTAMENTO-ESFORCO.md](docs/APONTAMENTO-ESFORCO.md) antes de criar ou
atualizar um card.

## Contribuindo (equipe)

1. Crie uma branch a partir da `main`: `feature/<assunto>-<seu-nome>`
2. Coloque seu nome no cabeçalho de autoria de todo arquivo que criar
3. Faça commits próprios, com mensagens que descrevam o que mudou
4. Abra um Pull Request para a `main` e peça revisão de um colega — o CI precisa
   passar antes do merge
5. Atualize o card no GitHub Projects, incluindo o **tempo gasto**

Detalhes em [docs/GIT-WORKFLOW.md](docs/GIT-WORKFLOW.md).
