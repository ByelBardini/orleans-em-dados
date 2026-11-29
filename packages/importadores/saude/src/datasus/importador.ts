// O importador do DATASUS: as bases do TabNet (SINASC, SIM, CNES, SIH) e o relatório da APS. Cada lote traz a série
// inteira, como no IBGE: `coletas.ano` é o ano da coleta, e `periodo`, o de cada linha.
import type { Importador } from '@orleans-em-dados/importador-nucleo';
import { DatasusClienteHttp, type ClienteDatasus } from './cliente';
import { consultaDosNascimentos } from './nascimentos';
import { consultaDosObitosInfantis } from './obitos';

export function criarImportadorDatasus({
  cliente = new DatasusClienteHttp(),
}: { cliente?: ClienteDatasus } = {}): Importador {
  return {
    id: 'datasus',
    fonte: 'datasus',
    // Semanal, segunda às 9h: o SIM e o SINASC mudam aos poucos, e o TabNet é lento.
    agenda: '0 9 * * 1',
    anosDaRodada: (agora) => [agora.getUTCFullYear()],
    consultas: [consultaDosNascimentos(cliente), consultaDosObitosInfantis(cliente)],
  };
}
