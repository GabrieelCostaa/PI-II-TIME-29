-- PI-II-TIME-29 - Projeto Integrador II
-- Arquivo: database/schema.sql
-- Autor: Gabriel Costa (@GabrieelCostaa)
-- Descrição: Estrutura do banco de dados relacional do Sistema de Acompanhamento
--            de Demandas de Desenvolvimento. Modelado a partir do Documento de Visão.
-- SGBD: MySQL 8.0 (escopo, seção 3 - Requisitos de ambiente)

-- Garante que o cliente que executa este script (docker-entrypoint-initdb.d,
-- CI, ou "mysql < schema.sql" na mão) declare utf8mb4 na conexão. Sem isto, o
-- cliente pode negociar um charset diferente do da coluna e o MySQL
-- "converte" os bytes UTF-8 do arquivo como se fossem latin1 - todo acento
-- grava corrompido (ex.: "histórico" vira "histÃ³rico") mesmo a coluna sendo
-- utf8mb4. Encontrado testando a API de ponta a ponta com os dados do seed.
SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS pi2_time29
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE pi2_time29;

-- ---------------------------------------------------------------------------
-- usuarios
-- Os três perfis de acesso do escopo, seção 2.1. O cadastro de usuários pode ser
-- previamente inserido no banco (2.1), por isso não há tela de CRUD de usuário.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome        VARCHAR(120)  NOT NULL,
  email       VARCHAR(160)  NOT NULL,
  senha_hash  VARCHAR(255)  NOT NULL,
  -- 2.1.1 Administrador | 2.1.2 Líder de Projeto | 2.1.3 Membro da Equipe
  perfil      ENUM('ADMINISTRADOR', 'LIDER_PROJETO', 'MEMBRO_EQUIPE') NOT NULL,
  ativo       BOOLEAN       NOT NULL DEFAULT TRUE,
  criado_em   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------------
-- projetos
-- Cada projeto possui diversas demandas associadas (escopo, seção 2).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projetos (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome       VARCHAR(120) NOT NULL,
  descricao  TEXT         NULL,
  ativo      BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------------
-- projeto_membros
-- Vínculo usuário<->projeto. É esta tabela que sustenta as permissões de
-- "visualizar os projetos AOS QUAIS ESTÁ VINCULADO" (2.1.2 e 2.1.3).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projeto_membros (
  projeto_id  INT UNSIGNED NOT NULL,
  usuario_id  INT UNSIGNED NOT NULL,
  criado_em   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (projeto_id, usuario_id),
  CONSTRAINT fk_pm_projeto FOREIGN KEY (projeto_id) REFERENCES projetos (id),
  CONSTRAINT fk_pm_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------------
-- demandas
-- Entidade principal do sistema (escopo, seção 2.2). Campos mínimos definidos
-- em 2.2.5; tipos em 2.2.1; prioridades em 2.2.2; status em 2.2.3.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS demandas (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  projeto_id         INT UNSIGNED NOT NULL,          -- toda demanda é obrigatoriamente vinculada a um projeto
  titulo             VARCHAR(160) NOT NULL,
  descricao          TEXT         NULL,
  tipo               ENUM('TAREFA', 'DEFEITO', 'MELHORIA', 'DOCUMENTACAO') NOT NULL,
  prioridade         ENUM('BAIXA', 'MEDIA', 'ALTA', 'CRITICA')             NOT NULL DEFAULT 'MEDIA',
  -- 2.2.3: "Ao ser criada, toda demanda deverá iniciar automaticamente com o status Aberta."
  status             ENUM('ABERTA', 'EM_ANDAMENTO', 'EM_REVISAO', 'CONCLUIDA', 'CANCELADA')
                     NOT NULL DEFAULT 'ABERTA',
  -- 2.2.5: o responsável PODE permanecer em branco na criação, por isso é anulável
  responsavel_id     INT UNSIGNED NULL,
  criado_por_id      INT UNSIGNED NOT NULL,
  prazo_finalizacao  DATE         NULL,              -- validado contra feriados nacionais pela API externa
  criado_em          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_demandas_projeto     FOREIGN KEY (projeto_id)     REFERENCES projetos (id),
  CONSTRAINT fk_demandas_responsavel FOREIGN KEY (responsavel_id) REFERENCES usuarios (id),
  CONSTRAINT fk_demandas_criador     FOREIGN KEY (criado_por_id)  REFERENCES usuarios (id),
  -- Índices para os filtros obrigatórios da seção 2.3
  KEY idx_demandas_status      (status),
  KEY idx_demandas_prioridade  (prioridade),
  KEY idx_demandas_tipo        (tipo),
  KEY idx_demandas_projeto     (projeto_id),
  KEY idx_demandas_responsavel (responsavel_id),
  KEY idx_demandas_prazo       (prazo_finalizacao),
  -- Suporta a busca textual por título ou descrição (2.3)
  FULLTEXT KEY ft_demandas_busca (titulo, descricao)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------------
-- comentarios (escopo, seção 2.2.6)
-- Todo comentário é obrigatoriamente vinculado a uma demanda E a um usuário,
-- e armazena obrigatoriamente a data e o horário do registro.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comentarios (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  demanda_id  INT UNSIGNED NOT NULL,
  usuario_id  INT UNSIGNED NOT NULL,
  texto       TEXT         NOT NULL,
  criado_em   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_comentarios_demanda FOREIGN KEY (demanda_id) REFERENCES demandas (id),
  CONSTRAINT fk_comentarios_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
  KEY idx_comentarios_demanda (demanda_id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------------
-- historico_demanda (escopo, seção 2.2.7)
-- Registro automático das alterações relevantes. Tabela SOMENTE-INSERÇÃO:
-- "O histórico de alterações não deverá ser apagado, mesmo que a demanda seja
--  cancelada." Por isso a API não expõe nenhuma rota de exclusão ou edição aqui.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS historico_demanda (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  demanda_id      INT UNSIGNED NOT NULL,
  usuario_id      INT UNSIGNED NOT NULL,          -- quem realizou a alteração
  campo           ENUM('STATUS', 'RESPONSAVEL', 'PRIORIDADE', 'PRAZO_FINALIZACAO',
                       'TIPO', 'TITULO', 'DESCRICAO', 'CANCELAMENTO', 'CRIACAO') NOT NULL,
  valor_anterior  VARCHAR(255) NULL,
  valor_novo      VARCHAR(255) NULL,
  criado_em       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_historico_demanda FOREIGN KEY (demanda_id) REFERENCES demandas (id),
  CONSTRAINT fk_historico_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
  KEY idx_historico_demanda (demanda_id, criado_em)
) ENGINE = InnoDB;
