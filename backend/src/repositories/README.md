# repositories/

Acesso ao banco de dados. **Só esta camada escreve SQL.**

Um arquivo por tabela: `usuarioRepository.ts`, `projetoRepository.ts`,
`demandaRepository.ts`, `comentarioRepository.ts`, `historicoRepository.ts`.

Regras:

- Consultas parametrizadas (`?`), nunca concatenação de strings — evita SQL injection.
- Funções que participam de uma transação recebem a `PoolConnection` como primeiro
  parâmetro; as demais usam o `pool` de `config/database.ts`.
- Converte `snake_case` do banco para `camelCase` dos tipos em `domain/tipos.ts`.
- **Nenhuma função de DELETE.** O escopo (2.2.8) proíbe exclusão física.
