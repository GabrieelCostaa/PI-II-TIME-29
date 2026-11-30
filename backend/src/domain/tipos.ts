/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/domain/tipos.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Contratos de dados do domínio. Espelham as tabelas de
 *            database/schema.sql e são o "idioma" trocado entre repositories,
 *            services e controllers.
 */

import type {
  CampoHistorico,
  PerfilUsuario,
  Prioridade,
  StatusDemanda,
  TipoDemanda,
} from './enums.js';

/** Usuário como é devolvido pela API - sem o hash da senha. */
export interface Usuario {
  id: number;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  criadoEm: string;
}

/** Projeto ao qual as demandas pertencem (cadastrado previamente no banco, escopo 2.1). */
export interface Projeto {
  id: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  criadoEm: string;
}

/** Demanda - entidade principal do sistema (escopo, seção 2.2). */
export interface Demanda {
  id: number;
  projetoId: number;
  titulo: string;
  descricao: string | null;
  tipo: TipoDemanda;
  prioridade: Prioridade;
  status: StatusDemanda;
  responsavelId: number | null;   // pode ficar em branco na criação (2.2.5)
  criadoPorId: number;
  prazoFinalizacao: string | null; // 'AAAA-MM-DD'
  criadoEm: string;
  atualizadoEm: string;
}

/** Demanda com os nomes resolvidos, formato usado na listagem (2.2.9). */
export interface DemandaDetalhada extends Demanda {
  projetoNome: string;
  responsavelNome: string | null;
}

/**
 * Comentário de uma demanda, com o nome do autor já resolvido e a data/hora do
 * registro (escopo 2.2.6).
 */
export interface Comentario {
  id: number;
  demandaId: number;
  usuarioId: number;
  usuarioNome: string;
  texto: string;
  criadoEm: string;
}

/**
 * Uma linha do histórico de alterações: qual campo mudou, de que valor para qual, e
 * quem alterou (escopo 2.2.7).
 */
export interface RegistroHistorico {
  id: number;
  demandaId: number;
  usuarioId: number;
  usuarioNome: string;
  campo: CampoHistorico;
  valorAnterior: string | null;
  valorNovo: string | null;
  criadoEm: string;
}

/** Critérios de filtro, busca e ordenação da listagem (escopo, seção 2.3). */
export interface FiltrosDemanda {
  status?: StatusDemanda;
  prioridade?: Prioridade;
  tipo?: TipoDemanda;
  responsavelId?: number;
  /** true = só demandas sem responsável atribuído (2.2.5). Ignora responsavelId quando presente. */
  semResponsavel?: boolean;
  projetoId?: number;
  /** Busca textual em título ou descrição. */
  busca?: string;
  ordenarPor?: 'prioridade' | 'criadoEm' | 'prazoFinalizacao' | 'status';
  ordem?: 'asc' | 'desc';
  pagina?: number;
  tamanhoPagina?: number;
}

/** Resumo exibido na tela inicial (escopo, seção 2.4). */
export interface ResumoDashboard {
  total: number;
  porStatus: Record<StatusDemanda, number>;
  porPrioridade: Record<Prioridade, number>;
  porTipo: Record<TipoDemanda, number>;
  criticasEmAberto: DemandaDetalhada[];
  proximasDoPrazo: DemandaDetalhada[];
}
