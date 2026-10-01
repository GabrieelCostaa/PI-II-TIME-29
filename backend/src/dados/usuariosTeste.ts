/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/dados/usuariosTeste.ts
 * Autor: Murilo Joaquim (@mu12348)
 * Descrição: Dados de teste em memória para autenticação e listagem de
 *            usuários (Reunião 4, seção 2.1: "nesta etapa, os dados ficarão
 *            armazenados em memória; a conexão com o banco de dados... será
 *            trabalhada nas próximas etapas"). Os cinco usuários abaixo são os
 *            mesmos já documentados no README.md principal ("Usuários de
 *            teste"), pra não criar uma segunda fonte da verdade divergente
 *            da que o resto do grupo já usa como referência.
 *
 *            IMPORTANTE: guardar a senha em texto puro só é aceitável nesta
 *            etapa (dado de teste, em memória, projeto educacional). Quando o
 *            banco de dados for integrado (próximas etapas), isso precisa
 *            virar um hash (ex.: bcrypt) - nunca a senha real de alguém salva
 *            em texto puro.
 */

import { PerfilUsuario } from '../domain/enums.js';
import type { Usuario } from '../domain/tipos.js';

/** Usuário de teste com senha. Este tipo nunca deve sair do backend. */
export interface UsuarioTeste extends Usuario {
  senha: string;
}

const CRIADO_EM = '2026-08-01T00:00:00.000Z';

export const usuariosTeste: UsuarioTeste[] = [
  {
    id: 1,
    nome: 'Ana Administradora',
    email: 'admin@time29.com',
    perfil: PerfilUsuario.ADMINISTRADOR,
    senha: 'senha123',
    ativo: true,
    criadoEm: CRIADO_EM,
  },
  {
    id: 2,
    nome: 'Bruno Líder',
    email: 'lider@time29.com',
    perfil: PerfilUsuario.LIDER_PROJETO,
    senha: 'senha123',
    ativo: true,
    criadoEm: CRIADO_EM,
  },
  {
    id: 3,
    nome: 'Carla Líder',
    email: 'carla@time29.com',
    perfil: PerfilUsuario.LIDER_PROJETO,
    senha: 'senha123',
    ativo: true,
    criadoEm: CRIADO_EM,
  },
  {
    id: 4,
    nome: 'Diego Membro',
    email: 'diego@time29.com',
    perfil: PerfilUsuario.MEMBRO_EQUIPE,
    senha: 'senha123',
    ativo: true,
    criadoEm: CRIADO_EM,
  },
  {
    id: 5,
    nome: 'Elisa Membro',
    email: 'elisa@time29.com',
    perfil: PerfilUsuario.MEMBRO_EQUIPE,
    senha: 'senha123',
    ativo: true,
    criadoEm: CRIADO_EM,
  },
];