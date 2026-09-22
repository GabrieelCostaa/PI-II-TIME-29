/*
 * Autor: Matheus Alves Kusuki de Almeida 
 * RA: 26007007
 * Componente Curricular: Projeto Integrador 2
 * Descrição: Utilitário para cálculo de prazo limite de demandas
 */

export function adicionarDiasUteis(dataInicio: string, diasUteis: number): string {
  // Converte a string de data garantindo o formato ISO (YYYY-MM-DD)
  const partes: string[] = dataInicio.split('-');
  const ano: number = parseInt(partes[0], 10);
  const mes: number = parseInt(partes[1], 10) - 1;
  const dia: number = parseInt(partes[2], 10);

  const data: Date = new Date(ano, mes, dia);
  let diasAdicionados: number = 0;

  while (diasAdicionados < diasUteis) {
    data.setDate(data.getDate() + 1);
    const diaDaSemana: number = data.getDay();

    // 0 = Domingo, 6 = Sábado
    if (diaDaSemana !== 0 && diaDaSemana !== 6) {
      diasAdicionados++;
    }
  }

  const anoFinal: string = data.getFullYear().toString();
  const mesFinal: string = String(data.getMonth() + 1).padStart(2, '0');
  const diaFinal: string = String(data.getDate()).padStart(2, '0');

  return `${anoFinal}-${mesFinal}-${diaFinal}`;
}

export default adicionarDiasUteis;
