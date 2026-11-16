/*
 * Autor: Matheus Alves Kusuki de Almeida 
 * RA: 26007007
 * Componente Curricular: Projeto Integrador 2
 * Descrição: Utilitário para cálculo de prazo limite de demandas
 */

export function adicionarDiasUteis(dataInicio: string, diasUteis: number): string {
  if (!dataInicio) {
    return '';
  }

  const partes = dataInicio.split('-');
  
  // Garantia de tipagem para o modo estrito do TypeScript (evita TS2345)
  const anoStr = partes[0] ?? '2026';
  const mesStr = partes[1] ?? '01';
  const diaStr = partes[2] ?? '01';

  const ano = parseInt(anoStr, 10);
  const mes = parseInt(mesStr, 10) - 1;
  const dia = parseInt(diaStr, 10);

  const data = new Date(ano, mes, dia);
  let diasAdicionados = 0;

  while (diasAdicionados < diasUteis) {
    data.setDate(data.getDate() + 1);
    const diaDaSemana = data.getDay();

    // 0 = Domingo, 6 = Sábado
    if (diaDaSemana !== 0 && diaDaSemana !== 6) {
      diasAdicionados++;
    }
  }

  const anoFinal = data.getFullYear().toString();
  const mesFinal = String(data.getMonth() + 1).padStart(2, '0');
  const diaFinal = String(data.getDate()).padStart(2, '0');

  return `${anoFinal}-${mesFinal}-${diaFinal}`;
}

export default adicionarDiasUteis;
