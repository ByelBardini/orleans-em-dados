// As contas do caderno de Saúde, sem banco: a mortalidade infantil em janela de 5 anos e as taxas por mil e por cento.
// Em inteiros e arredondando uma vez só, no fim; a tela só formata.

export type AnoDaMortalidade = { ano: number; obitos: number | null; nascidos: number | null; preliminar: boolean };

export type JanelaDaMortalidade = {
  de: number;
  ate: number;
  obitos: number;
  nascidos: number;
  /** Óbitos ÷ nascidos × 1.000 da janela inteira, com duas casas. */
  taxa: number | null;
  preliminar: boolean;
};

const TAMANHO_DA_JANELA = 5;

/** `eventos ÷ base × fator`, com `casas` casas, arredondando meio para cima. Nulo sem dado ou com base zero. */
function razao(eventos: number | null, base: number | null, fator: number, casas: number): number | null {
  if (eventos === null || base === null || base <= 0) return null;
  const escala = 10n ** BigInt(casas);
  const numerador = BigInt(Math.round(eventos)) * BigInt(fator) * escala * 2n + BigInt(Math.round(base));
  return Number(numerador / (BigInt(Math.round(base)) * 2n)) / Number(escala);
}

/** Por mil, com duas casas: 5 em 325 são 15,38. */
export const porMil = (eventos: number | null, base: number | null) => razao(eventos, base, 1000, 2);

/** Por mil moradores, com uma casa: as internações. */
export const porMilMoradores = (eventos: number | null, moradores: number | null) => razao(eventos, moradores, 1000, 1);

/** Por cento, com uma casa. */
export const percentualDe = (parte: number | null, total: number | null) => razao(parte, total, 100, 1);

/**
 * Os 5 anos mais recentes: soma dos óbitos ÷ soma dos nascidos × 1.000. Nunca a média das taxas de cada ano. Um ano da
 * janela sem dado deixa a janela nula, e não de 4 anos; ano preliminar marca a janela.
 */
export function janelaDeMortalidade(anos: readonly AnoDaMortalidade[]): JanelaDaMortalidade | null {
  const janela = [...anos].sort((a, b) => a.ano - b.ano).slice(-TAMANHO_DA_JANELA);
  if (janela.length < TAMANHO_DA_JANELA) return null;
  if (janela.some((a) => a.obitos === null || a.nascidos === null)) return null;
  const obitos = janela.reduce((s, a) => s + a.obitos!, 0);
  const nascidos = janela.reduce((s, a) => s + a.nascidos!, 0);
  return {
    de: janela[0]!.ano,
    ate: janela.at(-1)!.ano,
    obitos,
    nascidos,
    taxa: porMil(obitos, nascidos),
    preliminar: janela.some((a) => a.preliminar),
  };
}
