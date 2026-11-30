import { describe, expect, it } from 'vitest';
import { saudeResumoSchema } from '../../../src/api';

const lugares = { orleans: 80, regiao: 81.5, santaCatarina: 79, brasil: 70 };

const resumo = {
  disponivel: true,
  faltando: [],
  minimo: {
    ano: 2025,
    percentual: 21,
    minimo: 15,
    conferencia: 'conferido',
    serie: [
      { ano: 2024, percentual: 19.5, conferencia: 'diferenca' },
      { ano: 2025, percentual: 21, conferencia: 'conferido' },
    ],
  },
  gasto: {
    ano: 2025,
    liquidado: 1000000,
    porMorador: 40,
    conferencia: 'conferido',
    serie: [
      { ano: 2024, porMorador: null },
      { ano: 2025, porMorador: 40 },
    ],
  },
  deOndeVem: { ano: 2025, despesaTotal: 100, proprios: 60, percentualProprio: 60 },
  preNatal: { ano: 2024, percentual: 80, consultas7: 8, nascidos: 10, lugares },
  mortalidade: { de: 2021, ate: 2025, taxa: 8, obitos: 4, nascidos: 500, preliminar: true, lugares },
  aps: {
    competencia: '2025-09',
    cobertura: 125,
    esf: 9,
    lugares: { orleans: 125, regiao: null, santaCatarina: 110, brasil: 98 },
  },
};

describe('saudeResumoSchema', () => {
  it('aceita as séries do mínimo e do gasto e os lugares, com o lugar sem dado nulo', () => {
    const lido = saudeResumoSchema.parse(resumo);

    expect(lido.minimo?.serie).toHaveLength(2);
    expect(lido.aps?.lugares.regiao).toBeNull();
  });

  it('recusa campo a mais num ano da série do mínimo', () => {
    const comSobra = {
      ...resumo,
      minimo: { ...resumo.minimo, serie: [{ ano: 2025, percentual: 21, conferencia: 'conferido', valor: 1 }] },
    };

    expect(saudeResumoSchema.safeParse(comSobra).success).toBe(false);
  });

  it('recusa o pré-natal sem os lugares', () => {
    const { lugares: _semLugares, ...preNatal } = resumo.preNatal;

    expect(saudeResumoSchema.safeParse({ ...resumo, preNatal }).success).toBe(false);
  });
});
