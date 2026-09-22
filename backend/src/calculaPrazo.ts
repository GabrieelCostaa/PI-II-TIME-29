/*
 * Autor: Matheus Alves Kusuki de Almeida 
 * RA: 26007007
 * Componente Curricular: Projeto Integrador 2
 * Descrição: Utilitário para cálculo de prazo limite de demandas
 */

export function adicionarDiasUteis(dataInicio: string, diasUteis: number): string {
  const data = new Date(dataInicio);
  let diasAdicionados = 0;

  while (diasAdicionados < diasUteis) {
    data.setDate(data.getDate() + 1);
    const diaDaSemana = data.getDay();
    
    // 0 = Domingo, 6 = Sábado
    if (diaDaSemana !== 0 && diaDaSemana !== 6) {
      diasAdicionados++;
    }
  }

  return data.toISOString().split('T')[0];
}

export default adicionarDiasUteis;
