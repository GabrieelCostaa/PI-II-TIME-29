/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/domain/permissoes.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Matriz de permissões (RBAC) dos três perfis do escopo, seções
 *            2.1.1, 2.1.2 e 2.1.3. Junto com transicoes.ts, concentra todas as
 *            regras de "quem pode o quê" em um único ponto do sistema.
 */

import { PerfilUsuario } from './enums.js';

/** Ações sobre demandas que o sistema controla por perfil. */
export const Acao = {
  VISUALIZAR_TODOS_PROJETOS: 'VISUALIZAR_TODOS_PROJETOS',
  VISUALIZAR_TODOS_USUARIOS: 'VISUALIZAR_TODOS_USUARIOS',
  VISUALIZAR_TODAS_DEMANDAS: 'VISUALIZAR_TODAS_DEMANDAS',
  CRIAR_DEMANDA: 'CRIAR_DEMANDA',
  EDITAR_DEMANDA: 'EDITAR_DEMANDA',
  ATRIBUIR_RESPONSAVEL: 'ATRIBUIR_RESPONSAVEL',
  ALTERAR_PRIORIDADE: 'ALTERAR_PRIORIDADE',
  CANCELAR_DEMANDA: 'CANCELAR_DEMANDA',
  COMENTAR: 'COMENTAR',
  VISUALIZAR_HISTORICO: 'VISUALIZAR_HISTORICO',
} as const;
export type Acao = (typeof Acao)[keyof typeof Acao];

/**
 * O que cada perfil pode fazer.
 *
 * Observação importante sobre o alcance dessas ações: o Administrador enxerga
 * TODOS os projetos, usuários e demandas; o Líder de Projeto e o Membro da Equipe
 * enxergam apenas aquilo que pertence aos projetos AOS QUAIS ESTÃO VINCULADOS.
 * Esse recorte é aplicado consultando a tabela projeto_membros - ver
 * middlewares/autorizacao.ts.
 */
const PERMISSOES: Record<PerfilUsuario, readonly Acao[]> = {
  // 2.1.1 - Administrador: acesso mais amplo ao sistema
  ADMINISTRADOR: [
    Acao.VISUALIZAR_TODOS_PROJETOS,
    Acao.VISUALIZAR_TODOS_USUARIOS,
    Acao.VISUALIZAR_TODAS_DEMANDAS,
    Acao.CRIAR_DEMANDA,
    Acao.EDITAR_DEMANDA,
    Acao.ATRIBUIR_RESPONSAVEL,
    Acao.ALTERAR_PRIORIDADE,
    Acao.CANCELAR_DEMANDA,
    Acao.COMENTAR,
    Acao.VISUALIZAR_HISTORICO,
  ],
  // 2.1.2 - Líder de Projeto: mesmas ações, porém restritas aos seus projetos
  LIDER_PROJETO: [
    Acao.CRIAR_DEMANDA,
    Acao.EDITAR_DEMANDA,
    Acao.ATRIBUIR_RESPONSAVEL,
    Acao.ALTERAR_PRIORIDADE,
    Acao.CANCELAR_DEMANDA,
    Acao.COMENTAR,
    Acao.VISUALIZAR_HISTORICO,
  ],
  // 2.1.3 - Membro da Equipe: "não poderá concluir ou cancelar demandas, alterar
  // prioridade, atribuir ou alterar responsáveis, nem modificar informações
  // estruturais do projeto". Sobra comentar, ver o histórico e mover o próprio
  // trabalho pelas duas transições permitidas em transicoes.ts.
  MEMBRO_EQUIPE: [
    Acao.COMENTAR,
    Acao.VISUALIZAR_HISTORICO,
  ],
};

/**
 * Responde se um perfil tem permissão para uma ação, consultando a tabela PERMISSOES
 * acima.
 */
export function perfilPode(perfil: PerfilUsuario, acao: Acao): boolean {
  return PERMISSOES[perfil].includes(acao);
}

/**
 * Indica se o perfil enxerga o sistema inteiro ou apenas os projetos aos quais
 * está vinculado. Usado pelos repositórios para decidir se aplicam o filtro por
 * projeto_membros nas consultas.
 */
export function enxergaTodosOsProjetos(perfil: PerfilUsuario): boolean {
  return perfil === PerfilUsuario.ADMINISTRADOR;
}
