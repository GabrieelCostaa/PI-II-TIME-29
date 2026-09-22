/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/middlewares/validacao.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Auxiliares de validação de entrada, usados pelos controllers antes
 *            de repassar os dados aos services.
 */

import { ErroValidacao } from '../utils/erros.js';

/** Garante que o valor é um texto não vazio, devolvendo-o já sem espaços nas pontas. */
export function textoObrigatorio(valor: unknown, campo: string, tamanhoMaximo = 255): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new ErroValidacao(`O campo "${campo}" é obrigatório.`);
  }
  const texto = valor.trim();
  if (texto.length > tamanhoMaximo) {
    throw new ErroValidacao(`O campo "${campo}" deve ter no máximo ${tamanhoMaximo} caracteres.`);
  }
  return texto;
}

/** Garante que o valor pertence a uma das enumerações do domínio. */
export function valorDeEnum<T extends string>(
  valor: unknown,
  valoresAceitos: Readonly<Record<string, T>>,
  campo: string,
): T {
  const aceitos = Object.values(valoresAceitos);
  if (typeof valor !== 'string' || !aceitos.includes(valor as T)) {
    throw new ErroValidacao(`O campo "${campo}" deve ser um destes valores: ${aceitos.join(', ')}.`);
  }
  return valor as T;
}

/**
 * Garante que o valor é um identificador numérico positivo. Aceita número ou texto
 * só com dígitos (os parâmetros de rota chegam como texto). Recusa o resto de
 * propósito: Number(true) vale 1, e sem esta checagem um `true` viraria o id 1.
 */
export function idObrigatorio(valor: unknown, campo: string): number {
  const ehNumeroOuDigitos =
    typeof valor === 'number' || (typeof valor === 'string' && /^\d+$/.test(valor));
  const numero = ehNumeroOuDigitos ? Number(valor) : NaN;
  if (!Number.isInteger(numero) || numero <= 0) {
    throw new ErroValidacao(`O campo "${campo}" deve ser um identificador válido.`);
  }
  return numero;
}

/** Identificador que pode vir em branco: ausente -> undefined; null -> null. */
export function idOpcional(valor: unknown, campo: string): number | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  return idObrigatorio(valor, campo);
}

/**
 * Texto opcional: ausente -> undefined (não mexer); null ou só espaços -> null
 * (apagar); caso contrário, o texto sem espaços nas pontas.
 */
export function textoOpcional(
  valor: unknown,
  campo: string,
  tamanhoMaximo = 255,
): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  if (typeof valor !== 'string') {
    throw new ErroValidacao(`O campo "${campo}" deve ser um texto.`);
  }
  const texto = valor.trim();
  if (texto === '') return null;
  if (texto.length > tamanhoMaximo) {
    throw new ErroValidacao(`O campo "${campo}" deve ter no máximo ${tamanhoMaximo} caracteres.`);
  }
  return texto;
}

/**
 * Data opcional no formato AAAA-MM-DD. Confere também se o dia existe: o formato
 * sozinho aceitaria 2026-02-30, que o MySQL recusaria com um erro 500.
 */
export function dataOpcional(valor: unknown, campo: string): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null || valor === '') return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor) || !diaExiste(valor)) {
    throw new ErroValidacao(`O campo "${campo}" deve ser uma data válida no formato AAAA-MM-DD.`);
  }
  return valor;
}

function diaExiste(texto: string): boolean {
  const [ano, mes, dia] = texto.split('-').map(Number) as [number, number, number];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}
