/*
 * Autor: Matheus Alves Kusuki de Almeida 
 * RA: 26007007
 * Componente Curricular: Projeto Integrador 2
 * Descrição: Validação de prazos de demandas consultando a API de feriados nacionais.
 */

import axios from 'axios';

export async function ehFeriado(data: string) {
  try {
    // Pega o ano da data (exemplo: "2026")
    const ano = data.split('-')[0];

    // Busca a lista de feriados do ano na API
    const resposta = await axios.get('https://brasilapi.com.br/api/feriados/v1/' + ano);
    const feriados = resposta.data;

    // Verifica se a data está na lista de feriados
    const achou = feriados.find((f: any) => f.date === data);

    if (achou) {
      return true; // É feriado
    } else {
      return false; // Não é feriado
    }
  } catch (erro) {
    return false;
  }
}
