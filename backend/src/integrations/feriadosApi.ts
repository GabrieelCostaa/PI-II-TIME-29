/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/integrations/feriadosApi.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Integração com a API externa de feriados nacionais (BrasilAPI).
 *
 *            Atende ao requisito obrigatório do escopo, seção 2.2.5:
 *            "Será obrigatório o uso de uma API externa para verificar se a data
 *             inserida no prazo de finalização é um feriado nacional e, no caso
 *             afirmativo, apresentar uma mensagem de erro e impedir o cadastro
 *             ou atualização desse prazo."
 */

import { env } from '../config/env.js';
import { ErroValidacao } from '../utils/erros.js';

/**
 * Formato de cada feriado devolvido pela BrasilAPI (os nomes dos campos vêm em inglês
 * da própria API).
 */
interface FeriadoBrasilApi {
  date: string;   // 'AAAA-MM-DD'
  name: string;   // ex.: 'Independência do Brasil'
  type: string;   // 'national'
}

/**
 * Cache em memória, uma entrada por ano. A lista de feriados nacionais de um ano
 * não muda, então consultar a API externa mais de uma vez por ano seria
 * desperdício - e deixaria o cadastro de demandas lento.
 */
const cachePorAno = new Map<number, Map<string, string>>();

/**
 * Busca os feriados de um ano na BrasilAPI, ou devolve do cache se o ano já foi
 * consultado.
 */
async function carregarFeriadosDoAno(ano: number): Promise<Map<string, string>> {
  const emCache = cachePorAno.get(ano);
  if (emCache) return emCache;

  const resposta = await fetch(`${env.feriadosApiUrl}/${ano}`);
  if (!resposta.ok) {
    throw new Error(`API de feriados respondeu com status ${resposta.status}.`);
  }

  const feriados = (await resposta.json()) as FeriadoBrasilApi[];
  // Mapa data -> nome do feriado, para que a mensagem de erro possa dizer QUAL
  // feriado bloqueou a data.
  const mapa = new Map(feriados.map((f) => [f.date, f.name]));
  cachePorAno.set(ano, mapa);
  return mapa;
}

/**
 * Resposta da consulta: se a data é feriado e, quando for, o nome dele (usado na
 * mensagem de erro).
 */
export interface ResultadoFeriado {
  ehFeriado: boolean;
  nome?: string;
}

/** Consulta se uma data (formato 'AAAA-MM-DD') é feriado nacional. */
export async function consultarFeriado(data: string): Promise<ResultadoFeriado> {
  const ano = Number(data.slice(0, 4));
  if (!Number.isInteger(ano)) {
    throw new ErroValidacao('Data inválida. Use o formato AAAA-MM-DD.');
  }
  const feriados = await carregarFeriadosDoAno(ano);
  const nome = feriados.get(data);
  return nome ? { ehFeriado: true, nome } : { ehFeriado: false };
}

/**
 * Valida o prazo de finalização antes de gravá-lo, recusando feriados nacionais.
 *
 * Sobre indisponibilidade da API externa: se a consulta falhar, a validação é
 * recusada com HTTP 400 e uma mensagem explicando o motivo, em vez de gravar o
 * prazo sem verificação. O escopo trata a checagem como obrigatória, então
 * gravar "no escuro" seria descumprir o requisito silenciosamente. A decisão
 * está registrada em docs/ARQUITETURA.md.
 */
export async function validarPrazoFinalizacao(data: string | null | undefined): Promise<void> {
  // O prazo é opcional (2.2.5: "poderá ser definido no momento da criação ou
  // posteriormente"), então ausência de data não é erro.
  if (!data) return;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw new ErroValidacao('Prazo de finalização inválido. Use o formato AAAA-MM-DD.');
  }

  let resultado: ResultadoFeriado;
  try {
    resultado = await consultarFeriado(data);
  } catch (erro) {
    throw new ErroValidacao(
      'Não foi possível verificar se o prazo informado é um feriado nacional. ' +
        'Tente novamente em instantes.',
      { causa: erro instanceof Error ? erro.message : String(erro) },
    );
  }

  if (resultado.ehFeriado) {
    throw new ErroValidacao(
      `O prazo de finalização não pode ser um feriado nacional (${resultado.nome}). ` +
        'Escolha outra data.',
    );
  }
}
