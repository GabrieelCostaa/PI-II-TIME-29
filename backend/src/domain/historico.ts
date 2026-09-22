/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/domain/historico.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Transforma um registro do histórico de alterações na frase exibida
 *            na tela, seguindo o exemplo do escopo (2.2.7):
 *              "João alterou o status da demanda de Aberta para Em andamento."
 *
 *            Função pura, sem banco nem HTTP: pode ser conferida contra o texto do
 *            escopo em teste unitário. Fica no backend - e não em cada tela - para
 *            que a mesma alteração seja descrita sempre da mesma forma.
 */

import {
  CampoHistorico,
  ROTULOS_PRIORIDADE,
  ROTULOS_STATUS,
  ROTULOS_TIPO,
} from './enums.js';
import type { RegistroHistorico } from './tipos.js';

type DadosDaFrase = Pick<RegistroHistorico, 'usuarioNome' | 'campo' | 'valorAnterior' | 'valorNovo'>;

/**
 * Rótulo legível do valor gravado. O histórico guarda as chaves dos enums
 * ('EM_ANDAMENTO'); a frase mostra o rótulo ('Em andamento'). Valor desconhecido
 * aparece como está, em vez de sumir da frase.
 */
function rotulo(campo: CampoHistorico, valor: string): string {
  const tabelas: Partial<Record<CampoHistorico, Record<string, string>>> = {
    STATUS: ROTULOS_STATUS,
    CANCELAMENTO: ROTULOS_STATUS,
    PRIORIDADE: ROTULOS_PRIORIDADE,
    TIPO: ROTULOS_TIPO,
  };
  return tabelas[campo]?.[valor] ?? valor;
}

/** 'AAAA-MM-DD' -> 'DD/MM/AAAA'. */
function dataBr(data: string): string {
  const [ano, mes, dia] = data.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : data;
}

/** Frase "de X para Y" dos campos de valor simples (status, prioridade, tipo). */
function dePara(campo: CampoHistorico, anterior: string | null, novo: string | null): string {
  const a = anterior === null ? 'vazio' : rotulo(campo, anterior);
  const n = novo === null ? 'vazio' : rotulo(campo, novo);
  return `de ${a} para ${n}`;
}

export function descreverAlteracao(registro: DadosDaFrase): string {
  const { usuarioNome: autor, campo, valorAnterior: anterior, valorNovo: novo } = registro;

  switch (campo) {
    case CampoHistorico.CRIACAO:
      return `${autor} criou a demanda.`;

    case CampoHistorico.STATUS:
      return `${autor} alterou o status da demanda ${dePara(campo, anterior, novo)}.`;

    case CampoHistorico.PRIORIDADE:
      return `${autor} alterou a prioridade da demanda ${dePara(campo, anterior, novo)}.`;

    case CampoHistorico.TIPO:
      return `${autor} alterou o tipo da demanda ${dePara(campo, anterior, novo)}.`;

    case CampoHistorico.CANCELAMENTO:
      return anterior
        ? `${autor} cancelou a demanda, que estava ${rotulo(campo, anterior)}.`
        : `${autor} cancelou a demanda.`;

    // O responsável é gravado pelo nome (demandaService.alterarResponsavel).
    case CampoHistorico.RESPONSAVEL:
      if (anterior === null) return `${autor} atribuiu a demanda a ${novo}.`;
      if (novo === null) return `${autor} removeu ${anterior} como responsável pela demanda.`;
      return `${autor} alterou o responsável da demanda de ${anterior} para ${novo}.`;

    case CampoHistorico.PRAZO_FINALIZACAO:
      if (anterior === null) return `${autor} definiu o prazo de finalização para ${dataBr(novo ?? '')}.`;
      if (novo === null) return `${autor} removeu o prazo de finalização, que era ${dataBr(anterior)}.`;
      return `${autor} alterou o prazo de finalização de ${dataBr(anterior)} para ${dataBr(novo)}.`;

    case CampoHistorico.TITULO:
      return `${autor} alterou o título da demanda de "${anterior ?? ''}" para "${novo ?? ''}".`;

    // A descrição pode ser longa demais para uma frase; basta dizer que mudou.
    case CampoHistorico.DESCRICAO:
      return `${autor} alterou a descrição da demanda.`;
  }
}
