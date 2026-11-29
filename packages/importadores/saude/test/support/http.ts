// Fakes da rede: o transporte devolve as respostas preparadas e guarda o que foi pedido; a espera não espera.

export type Pedido = { url: string; metodo: string; corpo: string | null; tipo: string | null };

export class TransporteHttpFake {
  pedidos: Pedido[] = [];
  constructor(private respostas: (Response | Error)[]) {}
  buscar = async (url: string | URL, init?: RequestInit) => {
    const cabecalhos = new Headers(init?.headers);
    this.pedidos.push({
      url: String(url),
      metodo: init?.method ?? 'GET',
      corpo: init?.body === undefined || init?.body === null ? null : String(init.body),
      tipo: cabecalhos.get('content-type'),
    });
    const resposta = this.respostas.shift();
    if (!resposta) throw new Error('sem resposta preparada');
    if (resposta instanceof Error) throw resposta;
    return resposta;
  };
}

export class EsperaFake {
  pedidos: number[] = [];
  esperar = async (ms: number) => {
    this.pedidos.push(ms);
  };
}

/** Resposta com o corpo em latin1, como a do TabNet e a do SIOPS. */
export const respostaLatin1 = (texto: string, status = 200) =>
  new Response(Buffer.from(texto, 'latin1'), { status, headers: { 'content-type': 'text/html; charset=iso-8859-1' } });

export const respostaJson = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });

export const falhaHttp = (status: number) => new Response('', { status });
