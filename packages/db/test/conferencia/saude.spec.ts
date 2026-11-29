import { describe, expect, it } from 'vitest';
import {
  ACOES_DE_SAUDE,
  compararGastoDaFuncao,
  compararGastoEducacao,
  compararIndiceSaude,
  type SomaDoGasto,
} from '../../src/conferencia/conferencia.bo';

const etapas = (empenhado: number, liquidado: number, pago: number): SomaDoGasto[] => [
  { etapa: 'empenhado', valor: empenhado },
  { etapa: 'liquidado', valor: liquidado },
  { etapa: 'pago', valor: pago },
];

describe('compararIndiceSaude', () => {
  it('valor e percentual iguais ao centavo ficam conferidos', () => {
    expect(
      compararIndiceSaude(2024, { valor: 20342844.14, percentual: 22.64 }, { valor: 20342844.14, percentual: 22.64 }),
    ).toEqual({
      ano: 2024,
      estado: 'conferido',
      siops: { valor: 20342844.14, percentual: 22.64 },
      siconfi: { valor: 20342844.14, percentual: 22.64 },
      diferenca: { valor: 0, percentual: 0 },
    });
  });

  // Armadilha: o demonstrativo do SIOPS trunca o percentual (22,63 em 2024) onde o SICONFI arredonda (22,64).
  it('mesmo valor com o percentual a 0,01 ponto, truncado de um lado e arredondado do outro, fica conferido', () => {
    const resultado = compararIndiceSaude(
      2024,
      { valor: 20342844.14, percentual: 22.63 },
      { valor: 20342844.14, percentual: 22.64 },
    );

    expect(resultado).toMatchObject({ estado: 'conferido', diferenca: { valor: 0, percentual: -0.01 } });
  });

  it('percentual igual e valor diferente em R$ 0,01 é diferença: o percentual sozinho não confere', () => {
    const resultado = compararIndiceSaude(
      2024,
      { valor: 100.01, percentual: 22.64 },
      { valor: 100, percentual: 22.64 },
    );

    expect(resultado).toMatchObject({ estado: 'diferenca', diferenca: { valor: 0.01, percentual: 0 } });
  });

  it('mesmo valor com o percentual a 0,02 ponto é diferença', () => {
    expect(compararIndiceSaude(2024, { valor: 100, percentual: 22.62 }, { valor: 100, percentual: 22.64 }).estado).toBe(
      'diferenca',
    );
  });

  it('sem o Anexo 14 fica sem_siconfi, com o valor do SIOPS', () => {
    expect(compararIndiceSaude(2018, { valor: 1, percentual: 20 }, null)).toEqual({
      ano: 2018,
      estado: 'sem_siconfi',
      siops: { valor: 1, percentual: 20 },
      siconfi: null,
      diferenca: null,
    });
  });

  it('sem o SIOPS fica sem_siops', () => {
    expect(compararIndiceSaude(2017, null, { valor: 1, percentual: 20 }).estado).toBe('sem_siops');
  });
});

describe('compararGastoDaFuncao', () => {
  it('a função 10 igual à soma das ações de saúde nas três etapas fica conferida', () => {
    expect(compararGastoDaFuncao(2024, etapas(10, 9, 8), etapas(10, 9, 8), 'saúde')).toMatchObject({
      ano: 2024,
      estado: 'conferido',
    });
  });

  it('coleta da Betha sem nenhuma ação da lista compara com zero e fica em diferença', () => {
    const resultado = compararGastoDaFuncao(2024, etapas(10, 9, 8), etapas(0, 0, 0), 'saúde');

    if (resultado.estado !== 'diferenca') throw new Error('esperava diferença');
    expect(resultado.etapas[0]).toEqual({ etapa: 'empenhado', dca: 10, betha: 0, diferenca: 10, maior: 'dca' });
  });

  it('etapa ausente é erro de dado que cita a área', () => {
    expect(() => compararGastoDaFuncao(2024, etapas(1, 1, 1).slice(0, 2), etapas(1, 1, 1), 'saúde')).toThrow(
      'Conferência do gasto com saúde de 2024: falta a etapa pago',
    );
  });

  it('a educação segue com o mesmo resultado, pela mesma regra', () => {
    expect(compararGastoEducacao(2025, etapas(1, 1, 1), [])).toEqual({ ano: 2025, estado: 'sem_betha' });
    expect(() => compararGastoEducacao(2025, etapas(1, 1, 1).slice(0, 2), etapas(1, 1, 1))).toThrow(
      'Conferência do gasto com educação de 2025: falta a etapa pago',
    );
  });
});

describe('ACOES_DE_SAUDE', () => {
  it('são as oito ações do Fundo Municipal de Saúde, pelo nome', () => {
    expect(ACOES_DE_SAUDE).toEqual([
      'Manutenção da Secretaria de Saúde',
      'Manutenção dos Programas da Saúde - Estado',
      'Manutenção do Bloco de Atenção Básica',
      'Manutenção do Bloco de Atenção Média e Alta Complexidade Ambulatorial',
      'Manutenção do Bloco da Vigilância em Saúde',
      'Manutenção do Bloco de Assistência Farmacêutica',
      'Aquisição de Terreno, Construção, Ampliação e Reforma de Unidades de Saúde',
      'Aquisição de Veículo - Saúde',
    ]);
  });
});
