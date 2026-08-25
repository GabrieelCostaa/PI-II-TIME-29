# services/

Regras de negócio. É aqui que o escopo vira código.

`demandaService.ts` é o arquivo central. Toda alteração de demanda deve, dentro de
uma única transação (`emTransacao` de `config/database.ts`):

1. verificar a permissão do perfil — `domain/permissoes.ts`;
2. validar a transição de status — `domain/transicoes.ts`;
3. validar o prazo contra a API de feriados — `integrations/feriadosApi.ts`;
4. gravar os registros em `historico_demanda` — escopo 2.2.7.

Services não conhecem `Request` nem `Response`: sinalizam falha lançando os erros
de `utils/erros.ts`.
