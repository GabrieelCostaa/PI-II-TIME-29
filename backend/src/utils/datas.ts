/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/utils/datas.ts
 * Autor: Matheus Kusuki (@matheuskusukii)
 * Descrição: Utilitário de datas. Garante que um texto 'AAAA-MM-DD' é uma data
 *            REAL do calendário - o formato sozinho aceitaria '2026-02-31', e o
 *            MySQL recusaria a gravação com um erro 500 em vez de um 400 claro.
 */

/** true se o texto está no formato AAAA-MM-DD e existe no calendário. */
export function dataDoCalendarioValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const partes = texto.split('-').map(Number);
  const ano = partes[0] ?? 0;
  const mes = partes[1] ?? 0;
  const dia = partes[2] ?? 0;
  // Date normaliza datas impossíveis (31/02 vira 03/03); se o dia/mês mudarem, a data não existia.
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}
