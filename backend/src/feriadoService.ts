/*
 * Autor: Matheus Alves Kusuki de Almeida 
 * RA: 26007007
 * Componente Curricular: Projeto Integrador 2
 * Descrição: Validação de prazos de demandas consultando a API de feriados nacionais.
 */

import axios from 'axios';

interface Feriado {
  date: string;
  name: string;
  type: string;
}

export async function ehFeriado(data: string): Promise<boolean> {
  try {
    const ano = data.split('-')[0];
    const resposta = await axios.get<Feriado[]>('https://brasilapi.com.br/api/feriados/v1/' + ano);
    const feriados = resposta.data;

    const achou = feriados.some((f: Feriado) => f.date === data);

    return achou;
  } catch (erro) {
    return false;
  }
}

export default ehFeriado;
