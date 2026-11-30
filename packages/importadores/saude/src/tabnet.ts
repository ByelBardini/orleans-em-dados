// Cliente e leitor do TabNet (DATASUS e SIOPS): POST de formulário em latin1 com `formato=prn`, que devolve
// um HTML com as colunas separadas por ";" dentro de <PRE>. Formato desconhecido é erro, nunca lista vazia.
import type { ClienteHttp } from './http';
import { decodificarEntidades, textoLimpo } from './html';

export type CampoTabnet = readonly [nome: string, valor: string];

export type LinhaTabnet = { rotulo: string; valores: (string | null)[] };

export type TabelaTabnet = {
  cabecalho: string[];
  /** Sem a linha "Total": no SIOPS ela é a média dos anos, no DATASUS a soma; quem quiser total soma. */
  linhas: LinhaTabnet[];
  /** Os filtros que a página declara antes da tabela (`Município: 421170 ORLEANS`). */
  filtros: Record<string, string>;
  /** "Dados finais disponíveis até 2024": todo ano depois deste é preliminar. Nulo quando a página não diz. */
  finaisAte: number | null;
};

const LINHA_DE_TOTAL = 'Total';

/** Corpo de formulário em latin1, a codificação que o CGI do TabNet espera. */
export function corpoLatin1(campos: readonly CampoTabnet[]): string {
  const codificar = (texto: string) =>
    [...Buffer.from(texto, 'latin1')]
      .map((b) => {
        const c = String.fromCharCode(b);
        return /[0-9A-Za-z._-]/.test(c) ? c : `%${b.toString(16).toUpperCase().padStart(2, '0')}`;
      })
      .join('');
  return campos.map(([nome, valor]) => `${codificar(nome)}=${codificar(valor)}`).join('&');
}

/**
 * Célula → número em texto decimal (`1.575,58` → `1575.58`), sem passar por ponto flutuante.
 * O traço é zero onde a legenda da página diz que é ("Dado numérico igual a 0"), como no DATASUS; sem a
 * legenda, é "sem dado". Reticências e vazio são sem dado.
 */
export function numeroDoTabnet(celula: string, { tracoEhZero }: { tracoEhZero: boolean }): string | null {
  const texto = celula.trim();
  if (texto === '-') return tracoEhZero ? '0' : null;
  if (texto === '' || texto === '...') return null;
  if (!/^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/.test(texto)) {
    throw new Error(`TabNet: célula ${JSON.stringify(celula)} não é número`);
  }
  return texto.replace(/\./g, '').replace(',', '.');
}

// O ";" separa as células, mas também fecha as entidades do texto entre aspas ("Sa&uacute;de").
const celulasDaLinha = (linha: string) =>
  [...linha.matchAll(/\s*("[^"]*"|[^;]*)\s*(;|$)/g)]
    .filter((m, i, todas) => !(i === todas.length - 1 && m[0] === ''))
    .map(([, c]) => decodificarEntidades(c!.replace(/^"|"$/g, '')).trim());

export function lerTabnet(html: string): TabelaTabnet {
  const bloco = /<PRE>([\s\S]*?)<\/PRE>/i.exec(html);
  if (!bloco) throw new Error('TabNet: resposta sem o bloco <PRE> do formato prn');
  const linhasDoBloco = bloco[1]!
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && l !== '&');
  if (!linhasDoBloco.length) throw new Error('TabNet: bloco <PRE> sem cabeçalho');

  const tracoEhZero = /Dado num(é|&eacute;)rico igual a 0/i.test(html);
  const cabecalho = celulasDaLinha(linhasDoBloco[0]!);
  const linhas: LinhaTabnet[] = [];
  for (const linha of linhasDoBloco.slice(1)) {
    const [rotulo, ...valores] = celulasDaLinha(linha);
    if (valores.length + 1 !== cabecalho.length) {
      throw new Error(
        `TabNet: a linha "${rotulo}" tem ${valores.length + 1} células; o cabeçalho tem ${cabecalho.length}`,
      );
    }
    if (rotulo === LINHA_DE_TOTAL) continue;
    linhas.push({ rotulo: rotulo!, valores: valores.map((v) => numeroDoTabnet(v, { tracoEhZero })) });
  }

  const antes = html.slice(0, bloco.index + '<PRE>'.length);
  const filtros: Record<string, string> = {};
  for (const [, rotulo, valor] of antes.matchAll(/<b>([^<:]+):<\/b>\s*([^<]*)/gi)) {
    filtros[textoLimpo(rotulo!)] = textoLimpo(valor!);
  }

  const depois = textoLimpo(html.slice(bloco.index + bloco[0].length));
  const final = /Dados finais dispon[íi]veis at[ée] (\d{4})/i.exec(depois);
  return { cabecalho, linhas, filtros, finaisAte: final ? Number(final[1]) : null };
}

/** O ano é preliminar quando vem depois do último ano de dado final que a página declara. */
export function ehPreliminar(tabela: Pick<TabelaTabnet, 'finaisAte'>, ano: number): boolean {
  return tabela.finaisAte !== null && ano > tabela.finaisAte;
}

export class ClienteTabnet {
  constructor(private readonly http: ClienteHttp) {}

  /** POST da consulta com `formato=prn`; devolve a tabela lida. */
  async consultar(url: string, campos: readonly CampoTabnet[]): Promise<TabelaTabnet> {
    const corpo = corpoLatin1([...campos, ['formato', 'prn'], ['mostre', 'Mostra']]);
    return lerTabnet(await this.http.postarFormulario(url, corpo));
  }
}
