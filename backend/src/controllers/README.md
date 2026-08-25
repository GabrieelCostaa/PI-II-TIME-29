# controllers/

Camada fina de HTTP: lê `req`, valida a entrada com `middlewares/validacao.ts`,
chama o service e devolve JSON.

Não contém regra de negócio nem SQL. Erros são repassados com `next(erro)` para o
`tratadorErros`.
