import { describe, expect, it } from 'vitest';
import { compararMortalidade } from '../../src/conferencia/conferencia.bo';

describe('compararMortalidade', () => {
  it('óbitos ÷ nascidos × 1.000, com duas casas, igual ao IBGE fica igual', () => {
    expect(compararMortalidade(2024, { obitos: 7, nascidos: 455 }, 15.38)).toEqual({
      ano: 2024,
      estado: 'igual',
      taxa: 15.38,
      ibge: 15.38,
      diferenca: 0,
    });
  });

  it('a conta arredonda meio para cima na segunda casa', () => {
    // 1 ÷ 80 × 1.000 = 12,5; 1 ÷ 160 × 1.000 = 6,25; 1 ÷ 320 × 1.000 = 3,125 → 3,13.
    expect(compararMortalidade(2024, { obitos: 1, nascidos: 320 }, 3.13).taxa).toBe(3.13);
  });

  it('zero óbito é taxa zero', () => {
    expect(compararMortalidade(2024, { obitos: 0, nascidos: 300 }, 0)).toMatchObject({ estado: 'igual', taxa: 0 });
  });

  it('diferença de 0,01 ainda é igual, e de 0,02 já é diferença', () => {
    expect(compararMortalidade(2024, { obitos: 7, nascidos: 455 }, 15.39).estado).toBe('igual');
    expect(compararMortalidade(2024, { obitos: 7, nascidos: 455 }, 15.4)).toMatchObject({
      estado: 'diferenca',
      diferenca: 0.02,
    });
  });

  it('sem o IBGE do ano, fica sem_ibge, com a taxa', () => {
    expect(compararMortalidade(2024, { obitos: 7, nascidos: 455 }, null)).toEqual({
      ano: 2024,
      estado: 'sem_ibge',
      taxa: 15.38,
      ibge: null,
      diferenca: null,
    });
  });

  it('sem nascidos ou sem óbitos, não há taxa: sem_datasus', () => {
    expect(compararMortalidade(2024, { obitos: 5, nascidos: 0 }, 15.38).estado).toBe('sem_datasus');
    expect(compararMortalidade(2024, { obitos: null, nascidos: 325 }, 15.38).estado).toBe('sem_datasus');
  });
});
