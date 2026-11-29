// Cliente HTTP comum às fontes da saúde (SIOPS, TabNet, relatório da APS, FNS, ANS): nenhuma tem login.
// Repete 429, 5xx e erro de rede com espera exponencial, como o cliente do SICONFI; o resto é definitivo.
// Os servidores do DATASUS caem com frequência e às vezes só respondem em http.

/** O `fetch` global; injetado para o teste não sair para a rede. */
export type TransporteHttp = (url: string | URL, init?: RequestInit) => Promise<Response>;
export type Espera = (ms: number) => Promise<void>;

export const esperarDeVerdade: Espera = (ms) => new Promise<void>((r) => setTimeout(r, ms));

const MAX_TENTATIVAS = 4;
const TEMPO_LIMITE_MS = 120_000;

export class ClienteHttp {
  constructor(
    /** Nome da fonte nas mensagens de erro. */
    private readonly fonte: string,
    private readonly transporte: TransporteHttp = fetch,
    private readonly esperar: Espera = esperarDeVerdade,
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
    for (let tentativa = 1; ; tentativa++) {
      let r: Response;
      try {
        r = await this.transporte(url, { ...init, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
      } catch (err) {
        if (tentativa >= MAX_TENTATIVAS) throw err;
        await this.esperar(1000 * 2 ** tentativa);
        continue;
      }
      if (r.ok) return r;
      if ((r.status === 429 || r.status >= 500) && tentativa < MAX_TENTATIVAS) {
        await this.esperar(1000 * 2 ** tentativa);
        continue;
      }
      throw new Error(`${this.fonte}: HTTP ${r.status} em ${url.split('?')[0]}`);
    }
  }
}
