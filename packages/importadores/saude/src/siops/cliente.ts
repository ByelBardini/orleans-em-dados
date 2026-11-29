// O SIOPS: o Demonstrativo da LRF (HTML gerado por PHP) e o TabNet de indicadores municipais. Só http,
// latin1, sem login. Orleans é `421170` no demonstrativo e `4509` (código interno) no TabNet.
import { ClienteHttp, type Espera, type TransporteHttp } from '../http';
import { ClienteTabnet, type CampoTabnet, type TabelaTabnet } from '../tabnet';

export const SIOPS = {
  demonstrativo: 'http://siops.datasus.gov.br/rel_LRF.php',
  indicadores: 'http://siops-asp.datasus.gov.br/CGI/tabcgi.exe?SIOPS/serhist/municipio/mIndicadores.def',
  uf: '42',
  municipio: '421170',
  /** O código de Orleans no TabNet do SIOPS. */
  municipioNoTabnet: '4509',
  /** `cmbPeriodo=2` é o 6º bimestre no formulário do demonstrativo. */
  sextoBimestre: '2',
};

export type PedidoDeIndicadores = readonly CampoTabnet[];

export interface ClienteSiops {
  demonstrativo(ano: number): Promise<string>;
  indicadores(campos: PedidoDeIndicadores): Promise<TabelaTabnet>;
}

export class SiopsClienteHttp implements ClienteSiops {
  readonly #http: ClienteHttp;
  readonly #tabnet: ClienteTabnet;

  constructor(transporte?: TransporteHttp, esperar?: Espera) {
    this.#http = new ClienteHttp('SIOPS', transporte, esperar, { tentativas: 6 });
    this.#tabnet = new ClienteTabnet(this.#http);
  }

  demonstrativo(ano: number): Promise<string> {
    const corpo = new URLSearchParams({
      cmbAno: String(ano),
      cmbUF: SIOPS.uf,
      cmbPeriodo: SIOPS.sextoBimestre,
      'cmbMunicipio[]': SIOPS.municipio,
    });
    return this.#http.postarFormulario(SIOPS.demonstrativo, corpo.toString());
  }

  indicadores(campos: PedidoDeIndicadores): Promise<TabelaTabnet> {
    return this.#tabnet.consultar(SIOPS.indicadores, campos);
  }
}
