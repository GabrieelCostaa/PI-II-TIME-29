-- PI-II-TIME-29 - Projeto Integrador II
-- Arquivo: database/seed.sql
-- Autor: Gabriel Costa (@GabrieelCostaa)
-- Descrição: Carga inicial de dados. O escopo (seção 2.1) permite que projetos e
--            usuários sejam PREVIAMENTE INSERIDOS no banco, dispensando telas de
--            cadastro para essas entidades. As demandas cobrem todos os tipos,
--            prioridades e status para que o Dashboard (2.4) exiba números reais.
-- SGBD: Oracle Database Free 23
--
-- Senha de TODOS os usuários de teste: senha123
-- (hash bcrypt, custo 10 - a API nunca armazena senha em texto puro)
--
-- Executar DEPOIS de database/schema.sql, como o usuário pi2 no PDB FREEPDB1.

-- SET DEFINE OFF desliga a substituição de variáveis do SQL*Plus. Sem isto, um
-- "&" dentro de um texto faria o sqlplus parar e pedir um valor no meio da carga.
SET DEFINE OFF
WHENEVER SQLERROR EXIT FAILURE

-- Mesmo fuso do schema.sql e da API: as colunas criado_em usam LOCALTIMESTAMP,
-- que segue o fuso da sessão. Sem isto o container (UTC) gravaria tudo 3 horas
-- adiantado, e os registros do seed apareceriam mais novos que os criados pela
-- API - deixando o histórico fora de ordem.
ALTER SESSION SET TIME_ZONE = '-03:00';

-- ---------------------------------------------------------------------------
-- Usuários - um para cada perfil do escopo (2.1.1, 2.1.2 e 2.1.3)
-- ---------------------------------------------------------------------------
INSERT ALL
  INTO usuarios (id, nome, email, senha_hash, perfil) VALUES
    (1, 'Ana Administradora', 'admin@time29.com', '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'ADMINISTRADOR')
  INTO usuarios (id, nome, email, senha_hash, perfil) VALUES
    (2, 'Bruno Líder', 'lider@time29.com', '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'LIDER_PROJETO')
  INTO usuarios (id, nome, email, senha_hash, perfil) VALUES
    (3, 'Carla Líder', 'carla@time29.com', '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'LIDER_PROJETO')
  INTO usuarios (id, nome, email, senha_hash, perfil) VALUES
    (4, 'Diego Membro', 'diego@time29.com', '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'MEMBRO_EQUIPE')
  INTO usuarios (id, nome, email, senha_hash, perfil) VALUES
    (5, 'Elisa Membro', 'elisa@time29.com', '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'MEMBRO_EQUIPE')
SELECT 1 FROM dual;

-- ---------------------------------------------------------------------------
-- Projetos
-- ---------------------------------------------------------------------------
INSERT ALL
  INTO projetos (id, nome, descricao) VALUES
    (1, 'Portal do Aluno', 'Portal web de consulta de notas, faltas e histórico acadêmico.')
  INTO projetos (id, nome, descricao) VALUES
    (2, 'Aplicativo de Vendas', 'Aplicativo mobile de pedidos para a equipe comercial em campo.')
SELECT 1 FROM dual;

-- ---------------------------------------------------------------------------
-- Vínculos usuário <-> projeto
-- Diego só enxerga o projeto 1; Elisa só o projeto 2. É esse recorte que a API
-- usa para aplicar as permissões de Líder e de Membro da Equipe.
-- ---------------------------------------------------------------------------
INSERT ALL
  INTO projeto_membros (projeto_id, usuario_id) VALUES (1, 2)
  INTO projeto_membros (projeto_id, usuario_id) VALUES (1, 4)
  INTO projeto_membros (projeto_id, usuario_id) VALUES (2, 3)
  INTO projeto_membros (projeto_id, usuario_id) VALUES (2, 5)
SELECT 1 FROM dual;

-- ---------------------------------------------------------------------------
-- Demandas
-- Cobrem os 4 tipos (2.2.1), as 4 prioridades (2.2.2) e os 5 status (2.2.3),
-- incluindo demandas sem responsável.
--
-- PRAZOS RELATIVOS, e não datas fixas: o seed precisa continuar fazendo sentido
-- meses depois de escrito. Com datas fixas, toda demanda aparecia vencida no
-- Dashboard e o bloco "próximas do prazo" ficava vazio.
--
--   demandas 6 e 8  -> vencem dentro de 7 dias (alimentam "próximas do prazo", 2.4)
--   demanda  9      -> já vencida e ainda aberta (mostra o caso de atraso)
--   demandas 4 e 11 -> prazo no passado, mas já concluídas
--
-- Observação: este arquivo insere direto no banco, sem passar pela API, então a
-- validação de feriado nacional (2.2.5) não é aplicada aqui - ela vale para o
-- cadastro pela API, que é onde a regra precisa valer. Como os prazos são
-- relativos ao dia da carga, um deles pode coincidir com um feriado.
-- ---------------------------------------------------------------------------
INSERT ALL
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (1, 1, 'Corrigir erro ao exportar histórico em PDF',
     'O botão de exportar retorna erro 500 quando o aluno possui mais de 40 disciplinas cursadas.',
     'DEFEITO', 'CRITICA', 'ABERTA', 4, 2, TRUNC(SYSDATE) + 12)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (2, 1, 'Implementar filtro por semestre na tela de notas',
     'Permitir que o aluno filtre as notas exibidas por semestre letivo.',
     'TAREFA', 'ALTA', 'EM_ANDAMENTO', 4, 2, TRUNC(SYSDATE) + 18)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (3, 1, 'Melhorar contraste das cores do painel',
     'O contraste atual reprova nos critérios de acessibilidade WCAG AA.',
     'MELHORIA', 'MEDIA', 'EM_REVISAO', 4, 2, TRUNC(SYSDATE) + 26)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (4, 1, 'Documentar rotas da API de matrícula',
     'Escrever a documentação das rotas de matrícula para a equipe de integração.',
     'DOCUMENTACAO', 'BAIXA', 'CONCLUIDA', 2, 2, TRUNC(SYSDATE) - 40)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (5, 1, 'Remover tela de avisos legada',
     'Tela substituída pelo novo mural. Demanda cancelada após decisão do produto.',
     'TAREFA', 'BAIXA', 'CANCELADA', NULL, 2, NULL)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (6, 1, 'Sessão expira antes do tempo configurado',
     'Usuários relatam desconexão após poucos minutos de inatividade.',
     'DEFEITO', 'ALTA', 'ABERTA', NULL, 1, TRUNC(SYSDATE) + 3)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (7, 2, 'Sincronizar pedidos em modo offline',
     'O aplicativo deve enfileirar os pedidos feitos sem internet e sincronizá-los ao reconectar.',
     'TAREFA', 'CRITICA', 'EM_ANDAMENTO', 5, 3, TRUNC(SYSDATE) + 23)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (8, 2, 'Cálculo de comissão ignora desconto aplicado',
     'A comissão está sendo calculada sobre o valor cheio, e não sobre o valor com desconto.',
     'DEFEITO', 'CRITICA', 'EM_REVISAO', 5, 3, TRUNC(SYSDATE) + 5)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (9, 2, 'Adicionar leitura de código de barras',
     'Permitir incluir produtos no pedido pela câmera do celular.',
     'MELHORIA', 'MEDIA', 'ABERTA', NULL, 3, TRUNC(SYSDATE) - 4)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (10, 2, 'Reduzir tempo de abertura do catálogo',
     'O catálogo leva cerca de 8 segundos para abrir em aparelhos mais antigos.',
     'MELHORIA', 'ALTA', 'EM_ANDAMENTO', 5, 3, TRUNC(SYSDATE) + 33)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (11, 2, 'Escrever manual de uso para a equipe comercial',
     'Manual em PDF com o passo a passo das rotinas do aplicativo.',
     'DOCUMENTACAO', 'BAIXA', 'CONCLUIDA', 3, 3, TRUNC(SYSDATE) - 47)
  INTO demandas (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
    (12, 2, 'Validar CNPJ do cliente no cadastro do pedido',
     'Impedir o envio do pedido quando o CNPJ informado for inválido.',
     'TAREFA', 'MEDIA', 'ABERTA', 5, 3, TRUNC(SYSDATE) + 38)
SELECT 1 FROM dual;

-- ---------------------------------------------------------------------------
-- Comentários (2.2.6)
--
-- O id vai explícito, como nas demais tabelas, por uma razão do Oracle: em um
-- INSERT ALL o valor de uma coluna IDENTITY é avaliado UMA VEZ por comando, e
-- não por linha. Sem informar o id, as seis linhas receberiam id = 1 e a carga
-- falharia com "unique constraint violated".
-- ---------------------------------------------------------------------------
INSERT ALL
  INTO comentarios (id, demanda_id, usuario_id, texto) VALUES
    (1, 1, 4, 'Consegui reproduzir o erro no ambiente de homologação com o aluno de RA 2023001.')
  INTO comentarios (id, demanda_id, usuario_id, texto) VALUES
    (2, 1, 2, 'Prioridade elevada para crítica: o problema afeta a emissão de documentos oficiais.')
  INTO comentarios (id, demanda_id, usuario_id, texto) VALUES
    (3, 2, 4, 'Filtro implementado. Falta cobrir o caso do semestre em andamento.')
  INTO comentarios (id, demanda_id, usuario_id, texto) VALUES
    (4, 3, 2, 'Revisado. As cores atendem ao contraste mínimo, mas o texto secundário ainda precisa de ajuste.')
  INTO comentarios (id, demanda_id, usuario_id, texto) VALUES
    (5, 7, 5, 'Fila de sincronização pronta. Iniciando os testes de reconexão.')
  INTO comentarios (id, demanda_id, usuario_id, texto) VALUES
    (6, 8, 3, 'Confirmado o cálculo incorreto. Corrigir também os relatórios já emitidos.')
SELECT 1 FROM dual;

-- ---------------------------------------------------------------------------
-- Histórico de alterações (2.2.7)
-- Em produção estes registros são gravados automaticamente pela API. Aqui eles
-- são semeados para que a tela de Detalhes da Demanda já tenha o que exibir.
--
-- TODAS as 12 demandas têm ao menos o registro de CRIACAO. Antes, as demandas
-- 6, 9, 10 e 12 não tinham nenhum, e a tela de Detalhes abria com o histórico
-- vazio - parecendo defeito do sistema.
-- ---------------------------------------------------------------------------
INSERT ALL
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 1, 1,  2, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 2, 1,  2, 'PRIORIDADE',   'ALTA',         'CRITICA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 3, 1,  2, 'RESPONSAVEL',  NULL,           'Diego Membro')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 4, 2,  2, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 5, 2,  4, 'STATUS',       'ABERTA',       'EM_ANDAMENTO')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 6, 3,  2, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 7, 3,  4, 'STATUS',       'ABERTA',       'EM_ANDAMENTO')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 8, 3,  4, 'STATUS',       'EM_ANDAMENTO', 'EM_REVISAO')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES ( 9, 4,  2, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (10, 4,  2, 'STATUS',       'EM_REVISAO',   'CONCLUIDA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (11, 5,  2, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (12, 5,  2, 'CANCELAMENTO', 'ABERTA',       'CANCELADA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (13, 6,  1, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (14, 7,  3, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (15, 7,  5, 'STATUS',       'ABERTA',       'EM_ANDAMENTO')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (16, 8,  3, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (17, 8,  5, 'STATUS',       'EM_ANDAMENTO', 'EM_REVISAO')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (18, 9,  3, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (19, 10, 3, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (20, 10, 5, 'STATUS',       'ABERTA',       'EM_ANDAMENTO')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (21, 11, 3, 'CRIACAO',      NULL,           'ABERTA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (22, 11, 3, 'STATUS',       'EM_REVISAO',   'CONCLUIDA')
  INTO historico_demanda (id, demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES (23, 12, 3, 'CRIACAO',      NULL,           'ABERTA')
SELECT 1 FROM dual;

-- ---------------------------------------------------------------------------
-- Reposiciona as sequences das colunas IDENTITY.
--
-- Esta carga informa os ids à mão (1, 2, 3...) para manter as chaves
-- estrangeiras legíveis, mas o contador do IDENTITY continua no zero. Sem este
-- ajuste, o PRIMEIRO cadastro feito pela API tentaria gravar id = 1 e falharia
-- com "unique constraint violated" - exatamente o tipo de erro que só aparece na
-- hora da demonstração.
--
-- START WITH LIMIT VALUE reposiciona o contador no maior id já existente.
-- ---------------------------------------------------------------------------
ALTER TABLE usuarios MODIFY (id GENERATED BY DEFAULT AS IDENTITY (START WITH LIMIT VALUE));
ALTER TABLE projetos MODIFY (id GENERATED BY DEFAULT AS IDENTITY (START WITH LIMIT VALUE));
ALTER TABLE demandas MODIFY (id GENERATED BY DEFAULT AS IDENTITY (START WITH LIMIT VALUE));
ALTER TABLE comentarios MODIFY (id GENERATED BY DEFAULT AS IDENTITY (START WITH LIMIT VALUE));
ALTER TABLE historico_demanda MODIFY (id GENERATED BY DEFAULT AS IDENTITY (START WITH LIMIT VALUE));

COMMIT;
