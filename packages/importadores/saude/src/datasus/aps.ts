// Relatório da APS (relatorioaps.saude.gov.br, que substituiu o e-Gestor): a cobertura da atenção primária por
// competência, JSON sem login nem documentação. A cobertura é capacidade das equipes ÷ população e passa de 100%.
// A API tem município, UF e Brasil; não tem região de saúde.
import { tabelas } from '@orleans-em-dados/db';
import type { ConsultaImportada, RegistroBruto } from '@orleans-em-dados/importador-nucleo';
import { ClienteHttp, type Espera, type TransporteHttp } from '../http';
import { BRASIL, idExterno, ORLEANS, SANTA_CATARINA } from '../linhas';
import { normalizarDoTabnet } from './quadros';
import type { LinhaDeValor } from '../linhas';

export const APS = { api: 'https://relatorioaps-prd.saude.gov.br/cobertura/aps', primeiraCompetencia: '202101' };

export type PedidoDaAps = {
  unidadeGeografica: 'MUNICIPIO' | 'UF' | 'BRASIL';
  coUf?: string;
  coMunicipio?: string;
  nuCompInicio: string;
  nuCompFim: string;
};

export interface ClienteAps {
  cobertura(pedido: PedidoDaAps): Promise<unknown>;
}

export class ApsClienteHttp implements ClienteAps {
  readonly #http: ClienteHttp;
  constructor(transporte?: TransporteHttp, esperar?: Espera) {
    this.#http = new ClienteHttp('APS', transporte, esperar);
  }
  cobertura(pedido: PedidoDaAps): Promise<unknown> {
    const qs = new URLSearchParams(Object.entries(pedido).filter(([, v]) => v !== undefined) as [string, string][]);
    return this.#http.json(`${APS.api}?${qs}`);
  }
}

const LUGARES: { lugar: string; pedido: Omit<PedidoDaAps, 'nuCompInicio' | 'nuCompFim'> }[] = [
  { lugar: ORLEANS, pedido: { unidadeGeografica: 'MUNICIPIO', coUf: '42', coMunicipio: '421170' } },
  { lugar: SANTA_CATARINA, pedido: { unidadeGeografica: 'UF', coUf: '42' } },
  { lugar: BRASIL, pedido: { unidadeGeografica: 'BRASIL' } },
];

type LinhaDaApi = Record<string, unknown>;

const texto = (valor: unknown) => (typeof valor === 'number' ? String(valor) : null);
const somaDosPresentes = (...valores: unknown[]) => {
  const numeros = valores.filter((v): v is number => typeof v === 'number');
  return numeros.length ? String(numeros.reduce((s, v) => s + v, 0)) : null;
};

function registrosDaLinha(lugar: string, linha: LinhaDaApi): RegistroBruto[] {
  const [mes, ano] = String(linha.nuComp).split('/');
  const periodo = `${ano}-${mes}`;
  const registro = (indicador: string, valor: string | null, unidade: string, recorte = '') => ({
    id: idExterno(lugar, recorte, indicador, periodo),
    lugar,
    recorte,
    indicador,
    periodo,
    valor,
    unidade,
    preliminar: false,
  });
  return [
    registro('aps_cobertura', texto(linha.qtCobertura), '%'),
    registro('aps_capacidade', texto(linha.qtCapacidadeEquipe), 'pessoas'),
    registro('aps_populacao', texto(linha.qtPopulacao), 'pessoas'),
    registro('aps_equipes', texto(linha.qtEsf), 'equipes', 'esf'),
    registro('aps_equipes', somaDosPresentes(linha.qtEap20, linha.qtEap30), 'equipes', 'eap'),
  ];
}

const competencia = (data: Date) => `${data.getUTCFullYear()}${String(data.getUTCMonth() + 1).padStart(2, '0')}`;

export function consultaDaCobertura(aps: ClienteAps, agora: () => Date): ConsultaImportada<LinhaDeValor> {
  return {
    id: 900703,
    chave: 'aps_cobertura',
    tabela: tabelas.saudeValores,
    async coletar() {
      const fim = competencia(agora());
      const registros: RegistroBruto[] = [];
      const erros: string[] = [];
      for (const { lugar, pedido } of LUGARES) {
        const resposta = await aps.cobertura({ ...pedido, nuCompInicio: APS.primeiraCompetencia, nuCompFim: fim });
        if (!Array.isArray(resposta)) {
          erros.push(`APS: a resposta de ${pedido.unidadeGeografica} não é uma lista`);
          continue;
        }
        for (const linha of resposta as LinhaDaApi[]) {
          if (pedido.coMunicipio && linha.coMunicipioIbge !== pedido.coMunicipio) {
            erros.push(`APS: linha do município ${String(linha.coMunicipioIbge)}, esperado ${pedido.coMunicipio}`);
            continue;
          }
          if (!/^\d{2}\/\d{4}$/.test(String(linha.nuComp))) {
            erros.push(`APS: competência em formato desconhecido: ${JSON.stringify(linha.nuComp)}`);
            continue;
          }
          registros.push(...registrosDaLinha(lugar, linha));
        }
      }
      return {
        filtro: { nuCompInicio: APS.primeiraCompetencia, nuCompFim: fim },
        totalHits: registros.length,
        registros,
        erros: [...new Set(erros)],
      };
    },
    normalizar: normalizarDoTabnet,
    validar: (_coleta, linhas) => ({
      conferencia: [],
      erros: linhas.some((l) => l.lugar === ORLEANS) ? [] : ['aps_cobertura: a API não trouxe Orleans'],
    }),
  };
}
