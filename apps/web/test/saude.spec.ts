import { describe, expect, it } from 'vitest';
import { anosComDiferenca, fraseDoMinimo, seloDoIndice } from '../src/saude';
import { anoDoIndice } from './support/saude';

describe('fraseDoMinimo', () => {
  it('com o mínimo em reais, diz quanto a Prefeitura aplicou e quanto era o mínimo, no ano', () => {
    expect(fraseDoMinimo(anoDoIndice(2025, { aplicado: 11250000, minimoExigido: 7500000, percentual: 22.5 }))).toBe(
      'Em 2025, a Prefeitura aplicou R$ 11.250.000,00 em saúde, 22,5% da receita de impostos; o mínimo era R$ 7.500.000,00.',
    );
  });

  it('sem o mínimo em reais, como até 2019, diz o percentual e o piso de 15%', () => {
    expect(fraseDoMinimo(anoDoIndice(2018, { percentual: 24.05, aplicado: 10872329.51, minimoExigido: null }))).toBe(
      'Em 2018, a Prefeitura aplicou R$ 10.872.329,51 em saúde, 24,05% da receita de impostos; o mínimo é 15%.',
    );
  });

  it('sem o percentual do ano, não há frase', () => {
    expect(fraseDoMinimo(anoDoIndice(2025, { percentual: null }))).toBeNull();
  });
});

describe('seloDoIndice', () => {
  it('os anos conferidos vão para o título, com o SICONFI; os outros ficam em fonte única', () => {
    expect(
      seloDoIndice([anoDoIndice(2018, { conferencia: 'sem_siconfi' }), anoDoIndice(2024), anoDoIndice(2025)]),
    ).toEqual({
      estado: 'confere',
      titulo: 'conferido com o SICONFI em 2024 e 2025',
      motivo: 'Demais anos: fonte única.',
    });
  });

  it('sem nenhum ano conferido, é fonte única', () => {
    expect(seloDoIndice([anoDoIndice(2024, { conferencia: 'diferenca' })])).toEqual({
      estado: 'fonte-unica',
      titulo: 'fonte única, sem conferência',
    });
  });
});

describe('anosComDiferenca', () => {
  it('são os anos em que o SIOPS e o SICONFI diferem, em ordem', () => {
    expect(
      anosComDiferenca([
        anoDoIndice(2023, { conferencia: 'diferenca' }),
        anoDoIndice(2024),
        anoDoIndice(2025, { conferencia: 'diferenca' }),
      ]),
    ).toEqual([2023, 2025]);
  });
});
