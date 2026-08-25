/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/domain/enums.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Enumerações do domínio. Estes valores são a fonte da verdade da
 *            aplicação e refletem exatamente os ENUMs de database/schema.sql -
 *            se um mudar, o outro TEM de mudar junto.
 */

/** Perfis de acesso do escopo, seção 2.1. */
export const PerfilUsuario = {
  ADMINISTRADOR: 'ADMINISTRADOR',
  LIDER_PROJETO: 'LIDER_PROJETO',
  MEMBRO_EQUIPE: 'MEMBRO_EQUIPE',
} as const;
export type PerfilUsuario = (typeof PerfilUsuario)[keyof typeof PerfilUsuario];

/** Tipos de demanda do escopo, seção 2.2.1. */
export const TipoDemanda = {
  TAREFA: 'TAREFA',
  DEFEITO: 'DEFEITO',
  MELHORIA: 'MELHORIA',
  DOCUMENTACAO: 'DOCUMENTACAO',
} as const;
export type TipoDemanda = (typeof TipoDemanda)[keyof typeof TipoDemanda];

/** Prioridades do escopo, seção 2.2.2. */
export const Prioridade = {
  BAIXA: 'BAIXA',
  MEDIA: 'MEDIA',
  ALTA: 'ALTA',
  CRITICA: 'CRITICA',
} as const;
export type Prioridade = (typeof Prioridade)[keyof typeof Prioridade];

/** Status do escopo, seção 2.2.3. Toda demanda nasce em ABERTA. */
export const StatusDemanda = {
  ABERTA: 'ABERTA',
  EM_ANDAMENTO: 'EM_ANDAMENTO',
  EM_REVISAO: 'EM_REVISAO',
  CONCLUIDA: 'CONCLUIDA',
  CANCELADA: 'CANCELADA',
} as const;
export type StatusDemanda = (typeof StatusDemanda)[keyof typeof StatusDemanda];

/** Campos rastreados pelo histórico de alterações (escopo, seção 2.2.7). */
export const CampoHistorico = {
  STATUS: 'STATUS',
  RESPONSAVEL: 'RESPONSAVEL',
  PRIORIDADE: 'PRIORIDADE',
  PRAZO_FINALIZACAO: 'PRAZO_FINALIZACAO',
  TIPO: 'TIPO',
  TITULO: 'TITULO',
  DESCRICAO: 'DESCRICAO',
  CANCELAMENTO: 'CANCELAMENTO',
  CRIACAO: 'CRIACAO',
} as const;
export type CampoHistorico = (typeof CampoHistorico)[keyof typeof CampoHistorico];

/** Rótulos legíveis para exibição no frontend e nas mensagens de erro. */
export const ROTULOS_STATUS: Record<StatusDemanda, string> = {
  ABERTA: 'Aberta',
  EM_ANDAMENTO: 'Em andamento',
  EM_REVISAO: 'Em revisão',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
};

export const ROTULOS_PRIORIDADE: Record<Prioridade, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

export const ROTULOS_TIPO: Record<TipoDemanda, string> = {
  TAREFA: 'Tarefa',
  DEFEITO: 'Defeito',
  MELHORIA: 'Melhoria',
  DOCUMENTACAO: 'Documentação',
};

export const ROTULOS_PERFIL: Record<PerfilUsuario, string> = {
  ADMINISTRADOR: 'Administrador',
  LIDER_PROJETO: 'Líder de Projeto',
  MEMBRO_EQUIPE: 'Membro da Equipe',
};
