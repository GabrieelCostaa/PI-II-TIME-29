-- PI-II-TIME-29 - Projeto Integrador II
-- Arquivo: database/seed.sql
-- Autor: Gabriel Costa (@GabrieelCostaa)
-- Descrição: Carga inicial de dados. O escopo (seção 2.1) permite que projetos e
--            usuários sejam PREVIAMENTE INSERIDOS no banco, dispensando telas de
--            cadastro para essas entidades. As demandas cobrem todos os tipos,
--            prioridades e status para que o Dashboard (2.4) exiba números reais.
--
-- Senha de TODOS os usuários de teste: senha123
-- (hash bcrypt, custo 10 - a API nunca armazena senha em texto puro)

-- Força UTF-8 na conexão que executa este script. Sem isso, o cliente mysql do
-- container Docker usa latin1 por padrão e grava os acentos com dupla codificação
-- ("Líder" vira "LÃ­der"), porque lê os bytes UTF-8 do arquivo como se fossem latin1.
SET NAMES utf8mb4;

-- Mesmo fuso que a API usa (DB_TIMEZONE, em backend/src/config/database.ts). As
-- datas de criação desta carga vêm de DEFAULT CURRENT_TIMESTAMP; se o seed fosse
-- gravado em UTC e a API em Brasília, os registros do seed pareceriam 3 horas mais
-- novos que os criados pela API, e o histórico sairia fora de ordem.
SET time_zone = '-03:00';

USE pi2_time29;

-- ---------------------------------------------------------------------------
-- Usuários - um para cada perfil do escopo (2.1.1, 2.1.2 e 2.1.3)
-- ---------------------------------------------------------------------------
INSERT INTO usuarios (id, nome, email, senha_hash, perfil) VALUES
  (1, 'Ana Administradora', 'admin@time29.com',   '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'ADMINISTRADOR'),
  (2, 'Bruno Líder',        'lider@time29.com',   '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'LIDER_PROJETO'),
  (3, 'Carla Líder',        'carla@time29.com',   '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'LIDER_PROJETO'),
  (4, 'Diego Membro',       'diego@time29.com',   '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'MEMBRO_EQUIPE'),
  (5, 'Elisa Membro',       'elisa@time29.com',   '$2b$10$al0pUYzoguD1dE1siS2uZO8BR09BeP6BAFufvFWegn8mfAYRsmXbO', 'MEMBRO_EQUIPE');

-- ---------------------------------------------------------------------------
-- Projetos
-- ---------------------------------------------------------------------------
INSERT INTO projetos (id, nome, descricao) VALUES
  (1, 'Portal do Aluno',      'Portal web de consulta de notas, faltas e histórico acadêmico.'),
  (2, 'Aplicativo de Vendas', 'Aplicativo mobile de pedidos para a equipe comercial em campo.');

-- ---------------------------------------------------------------------------
-- Vínculos usuário <-> projeto
-- Diego só enxerga o projeto 1; Elisa só o projeto 2. É esse recorte que a API
-- usa para aplicar as permissões de Líder e de Membro da Equipe.
-- ---------------------------------------------------------------------------
INSERT INTO projeto_membros (projeto_id, usuario_id) VALUES
  (1, 2), (1, 4),
  (2, 3), (2, 5);

-- ---------------------------------------------------------------------------
-- Demandas
-- Cobrem os 4 tipos (2.2.1), as 4 prioridades (2.2.2) e os 5 status (2.2.3),
-- incluindo demandas sem responsável e demandas próximas do prazo.
--
-- As demandas 6 e 8 têm prazo dentro dos próximos dias de propósito: são elas que
-- alimentam o bloco "demandas próximas do prazo de finalização" do Dashboard (2.4).
-- Nenhum prazo aqui cai em feriado nacional - o cadastro seria recusado (2.2.5).
-- ---------------------------------------------------------------------------
INSERT INTO demandas
  (id, projeto_id, titulo, descricao, tipo, prioridade, status, responsavel_id, criado_por_id, prazo_finalizacao) VALUES
  (1,  1, 'Corrigir erro ao exportar histórico em PDF',
          'O botão de exportar retorna erro 500 quando o aluno possui mais de 40 disciplinas cursadas.',
          'DEFEITO', 'CRITICA', 'ABERTA', 4, 2, '2026-09-04'),
  (2,  1, 'Implementar filtro por semestre na tela de notas',
          'Permitir que o aluno filtre as notas exibidas por semestre letivo.',
          'TAREFA', 'ALTA', 'EM_ANDAMENTO', 4, 2, '2026-09-10'),
  (3,  1, 'Melhorar contraste das cores do painel',
          'O contraste atual reprova nos critérios de acessibilidade WCAG AA.',
          'MELHORIA', 'MEDIA', 'EM_REVISAO', 4, 2, '2026-09-18'),
  (4,  1, 'Documentar rotas da API de matrícula',
          'Escrever a documentação das rotas de matrícula para a equipe de integração.',
          'DOCUMENTACAO', 'BAIXA', 'CONCLUIDA', 2, 2, '2026-08-21'),
  (5,  1, 'Remover tela de avisos legada',
          'Tela substituída pelo novo mural. Demanda cancelada após decisão do produto.',
          'TAREFA', 'BAIXA', 'CANCELADA', NULL, 2, NULL),
  (6,  1, 'Sessão expira antes do tempo configurado',
          'Usuários relatam desconexão após poucos minutos de inatividade.',
          'DEFEITO', 'ALTA', 'ABERTA', NULL, 1, '2026-08-31'),
  (7,  2, 'Sincronizar pedidos em modo offline',
          'O aplicativo deve enfileirar os pedidos feitos sem internet e sincronizá-los ao reconectar.',
          'TAREFA', 'CRITICA', 'EM_ANDAMENTO', 5, 3, '2026-09-15'),
  (8,  2, 'Cálculo de comissão ignora desconto aplicado',
          'A comissão está sendo calculada sobre o valor cheio, e não sobre o valor com desconto.',
          'DEFEITO', 'CRITICA', 'EM_REVISAO', 5, 3, '2026-08-28'),
  (9,  2, 'Adicionar leitura de código de barras',
          'Permitir incluir produtos no pedido pela câmera do celular.',
          'MELHORIA', 'MEDIA', 'ABERTA', NULL, 3, '2026-10-09'),
  (10, 2, 'Reduzir tempo de abertura do catálogo',
          'O catálogo leva cerca de 8 segundos para abrir em aparelhos mais antigos.',
          'MELHORIA', 'ALTA', 'EM_ANDAMENTO', 5, 3, '2026-09-25'),
  (11, 2, 'Escrever manual de uso para a equipe comercial',
          'Manual em PDF com o passo a passo das rotinas do aplicativo.',
          'DOCUMENTACAO', 'BAIXA', 'CONCLUIDA', 3, 3, '2026-08-14'),
  (12, 2, 'Validar CNPJ do cliente no cadastro do pedido',
          'Impedir o envio do pedido quando o CNPJ informado for inválido.',
          'TAREFA', 'MEDIA', 'ABERTA', 5, 3, '2026-09-30');

-- ---------------------------------------------------------------------------
-- Comentários (2.2.6)
-- ---------------------------------------------------------------------------
INSERT INTO comentarios (demanda_id, usuario_id, texto) VALUES
  (1, 4, 'Consegui reproduzir o erro no ambiente de homologação com o aluno de RA 2023001.'),
  (1, 2, 'Prioridade elevada para crítica: o problema afeta a emissão de documentos oficiais.'),
  (2, 4, 'Filtro implementado. Falta cobrir o caso do semestre em andamento.'),
  (3, 2, 'Revisado. As cores atendem ao contraste mínimo, mas o texto secundário ainda precisa de ajuste.'),
  (7, 5, 'Fila de sincronização pronta. Iniciando os testes de reconexão.'),
  (8, 3, 'Confirmado o cálculo incorreto. Corrigir também os relatórios já emitidos.');

-- ---------------------------------------------------------------------------
-- Histórico de alterações (2.2.7)
-- Em produção estes registros são gravados automaticamente pela API. Aqui eles
-- são semeados para que a tela de Detalhes da Demanda já tenha o que exibir.
-- ---------------------------------------------------------------------------
INSERT INTO historico_demanda (demanda_id, usuario_id, campo, valor_anterior, valor_novo) VALUES
  (1,  2, 'CRIACAO',     NULL,           'ABERTA'),
  (1,  2, 'PRIORIDADE',  'ALTA',         'CRITICA'),
  (1,  2, 'RESPONSAVEL', NULL,           'Diego Membro'),
  (2,  2, 'CRIACAO',     NULL,           'ABERTA'),
  (2,  4, 'STATUS',      'ABERTA',       'EM_ANDAMENTO'),
  (3,  2, 'CRIACAO',     NULL,           'ABERTA'),
  (3,  4, 'STATUS',      'ABERTA',       'EM_ANDAMENTO'),
  (3,  4, 'STATUS',      'EM_ANDAMENTO', 'EM_REVISAO'),
  (4,  2, 'CRIACAO',     NULL,           'ABERTA'),
  (4,  2, 'STATUS',      'EM_REVISAO',   'CONCLUIDA'),
  (5,  2, 'CRIACAO',     NULL,           'ABERTA'),
  (5,  2, 'CANCELAMENTO','ABERTA',       'CANCELADA'),
  (7,  3, 'CRIACAO',     NULL,           'ABERTA'),
  (7,  5, 'STATUS',      'ABERTA',       'EM_ANDAMENTO'),
  (8,  3, 'CRIACAO',     NULL,           'ABERTA'),
  (8,  5, 'STATUS',      'EM_ANDAMENTO', 'EM_REVISAO'),
  (11, 3, 'CRIACAO',     NULL,           'ABERTA'),
  (11, 3, 'STATUS',      'EM_REVISAO',   'CONCLUIDA');
