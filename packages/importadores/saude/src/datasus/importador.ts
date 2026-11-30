// O importador do DATASUS: as bases do TabNet (SINASC, SIM, CNES, SIH) e o relatório da APS. Cada lote traz a série
// inteira, como no IBGE: `coletas.ano` é o ano da coleta, e `periodo`, o de cada linha.
import type { Importador } from '@orleans-em-dados/importador-nucleo';
import { ApsClienteHttp, consultaDaCobertura, type ClienteAps } from './aps';
import { DatasusClienteHttp, type ClienteDatasus } from './cliente';
import { consultaDosNascimentos } from './nascimentos';
import { consultaDosObitosInfantis } from './obitos';
import { consultaDasEquipes, consultaDasInternacoes, consultaDosLeitos } from './cnes-sih';

export function criarImportadorDatasus({
  cliente = new DatasusClienteHttp(),
  aps = new ApsClienteHttp(),
  agora = () => new Date(),
}: { cliente?: ClienteDatasus; aps?: ClienteAps; agora?: () => Date } = {}): Importador {
  const consultas = [
    consultaDosNascimentos(cliente),
    consultaDosObitosInfantis(cliente),
    consultaDaCobertura(aps, agora),
    consultaDasEquipes(cliente),
    consultaDosLeitos(cliente),
    consultaDasInternacoes(cliente),
  ];
  return {
    id: 'datasus',
    fonte: 'datasus',
    // Semanal, segunda às 9h: o SIM e o SINASC mudam aos poucos, e o TabNet é lento.
    agenda: '0 9 * * 1',
    anosDaRodada: (agora) => [agora.getUTCFullYear()],
    // O lote traz a série: a carga é só o ano corrente, para a subida do worker rodar o DATASUS uma vez depois do
    // deploy, sem esperar a segunda-feira. A janela não muda nada aqui.
    anosDaCarga: (agora) => consultas.map(({ chave }) => ({ chave, anos: [agora.getUTCFullYear()] })),
    consultas,
  };
}
