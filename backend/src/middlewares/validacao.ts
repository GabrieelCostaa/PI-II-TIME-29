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

/** Garante que o valor é um identificador numérico positivo. */
export function idObrigatorio(valor: unknown, campo: string): number {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) {
    throw new ErroValidacao(`O campo "${campo}" deve ser um identificador válido.`);
  }
  return numero;
}
