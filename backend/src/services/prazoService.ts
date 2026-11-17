/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/services/prazoService.ts
 * Autor: Henrique Monteiro (@HenriqueVMonteiro)
 * Descrição: Regras do prazo de finalização (escopo 2.2.5). Ficam num lugar só
 *            porque valem igual no cadastro (POST /demandas) e na alteração
 *            do prazo (PUT /demandas/:id): se cada um validasse do seu jeito,
 *            um feriado recusado no cadastro poderia passar na edição.
 */

import { validarPrazoFinalizacao } from '../integrations/feriadosApi.js';
import { dataDoCalendarioValida } from '../utils/datas.js';
import { ErroValidacao } from '../utils/erros.js';

/**
 * Recusa (400) um prazo que não seja uma data real, que já tenha passado ou que
 * caia em feriado nacional - esta última checagem consulta a API externa
 * exigida pelo escopo.
 */
export async function validarPrazo(prazo: string): Promise<void> {
  if (!dataDoCalendarioValida(prazo)) {
    throw new ErroValidacao('Prazo de finalização inválido. Use uma data real no formato AAAA-MM-DD.');
  }

  // O locale sv-SE formata a data como AAAA-MM-DD, no fuso do servidor - o
  // mesmo formato do prazo, então a comparação de texto é a de calendário.
  const hoje = new Date().toLocaleDateString('sv-SE');
  if (prazo < hoje) {
    throw new ErroValidacao('O prazo de finalização não pode ser anterior à data de hoje.');
  }

  await validarPrazoFinalizacao(prazo);
}
