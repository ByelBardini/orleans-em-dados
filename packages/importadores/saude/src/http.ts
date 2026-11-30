// Cliente HTTP comum às fontes da saúde (SIOPS, TabNet, relatório da APS, FNS, ANS): nenhuma tem login.
// Repete 429, 5xx e erro de rede com espera exponencial, como o cliente do SICONFI; o resto é definitivo.
// Os servidores do DATASUS caem com frequência e às vezes só respondem em http.

/** O `fetch` global; injetado para o teste não sair para a rede. */
export type TransporteHttp = (url: string | URL, init?: RequestInit) => Promise<Response>;
export type Espera = (ms: number) => Promise<void>;

export const esperarDeVerdade: Espera = (ms) => new Promise<void>((r) => setTimeout(r, ms));

const TENTATIVAS_PADRAO = 4;
const ESPERA_MAXIMA_MS = 30_000;
const TEMPO_LIMITE_MS = 120_000;

export class ClienteHttp {
  constructor(
    /** Nome da fonte nas mensagens de erro. */
    private readonly fonte: string,
    private readonly transporte: TransporteHttp = fetch,
    private readonly esperar: Espera = esperarDeVerdade,
    /** O DATASUS recusa conexão por minutos: as fontes dele pedem mais tentativas. */
    private readonly opcoes: { tentativas?: number } = {},
  ) {}

  /** POST de formulário; a resposta é lida em latin1, a codificação do TabNet e do SIOPS. */
  async postarFormulario(url: string, corpo: string): Promise<string> {
    const r = await this.#pedir(url, {
      method: 'POST',
      body: corpo,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    return Buffer.from(await r.arrayBuffer()).toString('latin1');
  }

  async json<T = unknown>(url: string): Promise<T> {
    const r = await this.#pedir(url, { headers: { Accept: 'application/json' } });
    return (await r.json()) as T;
  }

  /** GET de texto em latin1 (CSV da ANS). */
  async textoLatin1(url: string): Promise<string> {
    const r = await this.#pedir(url, {});
    return Buffer.from(await r.arrayBuffer()).toString('latin1');
  }

  async #pedir(url: string, init: RequestInit): Promise<Response> {
    const maximo = this.opcoes.tentativas ?? TENTATIVAS_PADRAO;
    const aguardar = (tentativa: number) => this.esperar(Math.min(1000 * 2 ** tentativa, ESPERA_MAXIMA_MS));
    for (let tentativa = 1; ; tentativa++) {
      let r: Response;
      try {
        r = await this.transporte(url, { ...init, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
      } catch (err) {
        if (tentativa >= maximo) throw this.#semConexao(url, err);
        await aguardar(tentativa);
        continue;
      }
      if (r.ok) return r;
      if ((r.status === 429 || r.status >= 500) && tentativa < maximo) {
        await aguardar(tentativa);
        continue;
      }
      throw new Error(`${this.fonte}: HTTP ${r.status} em ${url.split('?')[0]}`);
    }
  }

  /** O `fetch failed` do Node esconde a causa (`UND_ERR_CONNECT_TIMEOUT`, `ECONNRESET`) no `cause`. */
  #semConexao(url: string, err: unknown): Error {
    const e = err as { name?: string; cause?: { code?: string } };
    const causa = e.cause?.code ?? e.name ?? 'erro de rede';
    return new Error(`${this.fonte}: sem conexão (${causa}) em ${url.split('?')[0]}`, { cause: err });
  }
}
