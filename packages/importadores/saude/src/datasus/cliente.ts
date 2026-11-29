// O TabNet do DATASUS: o formulário de cada base (`.def`, com os arquivos e os filtros) e a consulta `prn`.
// Sem login, só http, latin1. Orleans é `176` nas bases de SC; a Região de Saúde Carbonífera, `15`.
import { ClienteHttp, type Espera, type TransporteHttp } from '../http';
import { ClienteTabnet, type CampoTabnet, type TabelaTabnet } from '../tabnet';

export const DATASUS = { tabnet: 'http://tabnet.datasus.gov.br/cgi/tabcgi.exe' };

export const urlDaBase = (def: string) => `${DATASUS.tabnet}?${def}.def`;

export interface ClienteDatasus {
  /** O HTML do formulário da base (`sinasc/cnv/nvsc`). */
  formulario(def: string): Promise<string>;
  consultar(def: string, campos: readonly CampoTabnet[]): Promise<TabelaTabnet>;
}

export class DatasusClienteHttp implements ClienteDatasus {
  readonly #http: ClienteHttp;
  readonly #tabnet: ClienteTabnet;

  constructor(transporte?: TransporteHttp, esperar?: Espera) {
    // O TabNet recusa conexão em rajadas (timeout de conexão várias vezes seguidas): 10 tentativas, até ~3 min de espera.
    this.#http = new ClienteHttp('DATASUS', transporte, esperar, { tentativas: 10 });
    this.#tabnet = new ClienteTabnet(this.#http);
  }

  formulario(def: string): Promise<string> {
    return this.#http.textoLatin1(urlDaBase(def));
  }

  consultar(def: string, campos: readonly CampoTabnet[]): Promise<TabelaTabnet> {
    return this.#tabnet.consultar(urlDaBase(def), campos);
  }
}
