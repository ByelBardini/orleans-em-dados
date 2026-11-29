import { describe, expect, it } from 'vitest';
import { janelaDeMortalidade, percentualDe, porMil, porMilMoradores } from '../../../src/modules/saude/taxas';

const ano = (numero: number, obitos: number | null, nascidos: number | null, preliminar = false) => ({
  ano: numero,
  obitos,
  nascidos,
  preliminar,
});

describe('janelaDeMortalidade', () => {
  it('soma os óbitos e os nascidos dos 5 anos e divide uma vez: nunca a média das taxas', () => {
    // As taxas de cada ano seriam 16,67, 13,33, 10, 10 e 15,38, de média 13,08; a da janela é 21 ÷ 1.590 × 1.000.
    const anos = [ano(2020, 5, 300), ano(2021, 4, 300), ano(2022, 3, 300), ano(2023, 3, 300), ano(2024, 6, 390)];

    expect(janelaDeMortalidade(anos)).toEqual({
      de: 2020,
      ate: 2024,
      obitos: 21,
      nascidos: 1590,
      taxa: 13.21,
      preliminar: false,
    });
  });

  it('a janela é a dos 5 anos mais recentes', () => {
    const anos = [2019, 2020, 2021, 2022, 2023, 2024].map((a) => ano(a, 1, 100));

    expect(janelaDeMortalidade(anos)).toMatchObject({ de: 2020, ate: 2024, obitos: 5, nascidos: 500, taxa: 10 });
  });

  it('com um ano da janela sem dado, a janela é nula, e não de 4 anos', () => {
    const anos = [ano(2020, 1, 100), ano(2021, null, 100), ano(2022, 1, 100), ano(2023, 1, 100), ano(2024, 1, 100)];

    expect(janelaDeMortalidade(anos)).toBeNull();
  });

  it('com menos de 5 anos, não há janela', () => {
    expect(janelaDeMortalidade([ano(2023, 1, 100), ano(2024, 1, 100)])).toBeNull();
  });

  it('janela com ano preliminar fica marcada como preliminar', () => {
    const anos = [2021, 2022, 2023, 2024, 2025].map((a) => ano(a, 1, 100, a === 2025));

    expect(janelaDeMortalidade(anos)?.preliminar).toBe(true);
  });

  it('zero óbito na janela é taxa zero', () => {
    const anos = [2020, 2021, 2022, 2023, 2024].map((a) => ano(a, 0, 100));

    expect(janelaDeMortalidade(anos)?.taxa).toBe(0);
  });
});

describe('porMil', () => {
  it('7 óbitos em 455 nascidos são 15,38 por mil', () => {
    expect(porMil(7, 455)).toBe(15.38);
  });

  it('arredonda meio para cima na segunda casa', () => {
    expect(porMil(1, 320)).toBe(3.13);
  });

  it.each([
    [5, 0],
    [null, 455],
    [5, null],
  ])('%s por %s não tem taxa, sem divisão por zero', (eventos, base) => {
    expect(porMil(eventos, base)).toBeNull();
  });
});

describe('porMilMoradores', () => {
  it('2.893 internações em 25.000 moradores são 115,7 por mil, com uma casa', () => {
    expect(porMilMoradores(2893, 25000)).toBe(115.7);
  });
});

describe('percentualDe', () => {
  it('beneficiários ÷ moradores, com uma casa', () => {
    expect(percentualDe(5000, 25000)).toBe(20);
  });

  it('sem moradores, sem percentual', () => {
    expect(percentualDe(5000, 0)).toBeNull();
  });
});
