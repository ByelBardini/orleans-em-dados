// SIM: óbitos de menores de 1 ano por residência, sem nenhum recorte (sexo, raça, causa): em município pequeno, o
// cruzamento reidentifica. A taxa (óbitos ÷ nascidos × 1.000) é conta da API, em janela de 5 anos.
import { tabelas } from '@orleans-em-dados/db';
import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import type { LinhaDeValor } from '../linhas';
import type { ClienteDatasus } from './cliente';
import { coletarDoTabnet, normalizarDoTabnet, type DeclaracaoDoTabnet } from './quadros';

export const OBITOS_INFANTIS: DeclaracaoDoTabnet = {
  bases: { estado: 'sim/cnv/inf10sc', brasil: 'sim/cnv/inf10uf' },
  linha: 'Ano_do_Óbito',
  incremento: 'Óbitos_p/Residênc',
  quadros: [{ coluna: null, chave: '' }],
  indicador: 'obitos_infantis',
  unidade: 'pessoas',
  primeiroAno: 2013,
  temPreliminar: true,
};

export function consultaDosObitosInfantis(cliente: ClienteDatasus): ConsultaImportada<LinhaDeValor> {
  return {
    id: 900702,
    chave: 'datasus_obitos_infantis',
    tabela: tabelas.saudeValores,
    async coletar() {
      const { filtro, registros, erros } = await coletarDoTabnet(cliente, OBITOS_INFANTIS);
      return { filtro, totalHits: registros.length, registros, erros };
    },
    normalizar: normalizarDoTabnet,
    validar: (_coleta, linhas) => ({
      conferencia: [],
      erros: linhas.some((l) => l.lugar === '4211702') ? [] : ['datasus_obitos_infantis: o TabNet não trouxe Orleans'],
    }),
  };
}
