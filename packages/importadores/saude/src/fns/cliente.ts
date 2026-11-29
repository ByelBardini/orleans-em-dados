// O Fundo Nacional de Saúde: repasses fundo a fundo da União ao Fundo Municipal de Saúde, por bloco e grupo.
// JSON sem login; o município vai pelo código de 6 dígitos, e a resposta não o repete.
import { ClienteHttp, type Espera, type TransporteHttp } from '../http';

export const FNS = {
  api: 'https://consultafns.saude.gov.br/recursos/consulta-consolidada/repasse-bloco',
  uf: 'SC',
  municipio: '421170',
};

export type ItemDoFns = {
  codigo?: number;
  nome?: string;
  vlTotal: number;
  vlDesconto: number;
  vlLiquido: number;
  repasses: ItemDoFns[];
};

export type RespostaDoFns = { resultado?: ItemDoFns[] };

export interface ClienteFns {
  repasses(ano: number): Promise<RespostaDoFns>;
}

export class FnsClienteHttp implements ClienteFns {
  readonly #http: ClienteHttp;
  constructor(transporte?: TransporteHttp, esperar?: Espera) {
    this.#http = new ClienteHttp('FNS', transporte, esperar);
  }

  repasses(ano: number): Promise<RespostaDoFns> {
    const qs = new URLSearchParams({ ano: String(ano), sgUf: FNS.uf, coMunicipioIbge: FNS.municipio });
    return this.#http.json<RespostaDoFns>(`${FNS.api}?${qs}`);
  }
}
