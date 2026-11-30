import type { FastifyInstance } from 'fastify';
import { saudeResumoSchema } from '@orleans-em-dados/contracts';
import { pool } from '@orleans-em-dados/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { popularCenario } from '../../../../packages/importadores/fixtures/src/banco-de-teste';
import { siconfiSaude, siopsDemonstrativo } from '../../../../packages/importadores/fixtures/src/saude';
import { criarApp } from '../../src/app';

let app: FastifyInstance;

const pedir = async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/saude/resumo' });
  return { status: resposta.statusCode, corpo: saudeResumoSchema.parse(resposta.json()) };
};

beforeAll(() => {
  app = criarApp();
});
beforeEach(() => popularCenario({ saude: {} }));
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('GET /api/saude/resumo', () => {
  it('cada cartão traz o último ano com número', async () => {
    const { status, corpo } = await pedir();

    expect(status).toBe(200);
    expect(corpo).toMatchObject({
      disponivel: true,
      minimo: { ano: 2025, percentual: 21, minimo: 15, conferencia: 'conferido' },
      gasto: { ano: 2025, liquidado: 0, conferencia: 'diferenca' },
      deOndeVem: { ano: 2025, despesaTotal: 17500000, proprios: 10500000, percentualProprio: 60 },
      preNatal: { ano: 2024, percentual: 80, consultas7: 272, nascidos: 340 },
      mortalidade: { de: 2021, ate: 2025, taxa: 8.86, obitos: 14, nascidos: 1580, preliminar: true },
      aps: { competencia: '2025-09', cobertura: 125, esf: 9 },
    });
  });

  it('o mínimo traz a série do índice, um ano por linha, com a conferência de cada ano', async () => {
    const { corpo } = await pedir();

    expect(corpo.minimo?.serie).toEqual([
      { ano: 2024, percentual: 21, conferencia: 'conferido' },
      { ano: 2025, percentual: 21, conferencia: 'conferido' },
    ]);
  });

  it('o gasto traz a série por morador da função 10, a mesma da aba Dinheiro', async () => {
    const { corpo } = await pedir();
    const dinheiro = (await app.inject({ method: 'GET', url: '/api/saude/dinheiro' })).json();

    expect(corpo.gasto?.serie).toEqual(
      dinheiro.gasto.anos.map((a: { ano: number; porMorador: number | null }) => ({
        ano: a.ano,
        porMorador: a.porMorador,
      })),
    );
    expect(corpo.gasto?.serie.at(-1)?.ano).toBe(corpo.gasto?.ano);
  });

  it('pré-natal, mortalidade e APS trazem os lugares do mesmo ano ou da mesma janela', async () => {
    const { corpo } = await pedir();

    expect(corpo.preNatal?.lugares).toEqual({ orleans: 80, regiao: 80, santaCatarina: 80, brasil: 80 });
    expect(corpo.mortalidade?.lugares).toEqual({ orleans: 8.86, regiao: 8.53, santaCatarina: 8.35, brasil: 11.54 });
    expect(corpo.aps?.lugares).toEqual({ orleans: 125, regiao: null, santaCatarina: 110, brasil: 98 });
  });

  it('o último ano do índice só com o SIOPS sai em fonte única: sem_siconfi', async () => {
    await popularCenario({
      saude: {
        siops_demonstrativo: [siopsDemonstrativo({ ano: 2024 }), siopsDemonstrativo({ ano: 2025 })],
        siconfi_saude: [siconfiSaude({ ano: 2024 })],
      },
    });

    const { corpo } = await pedir();

    expect(corpo.minimo).toMatchObject({ ano: 2025, conferencia: 'sem_siconfi' });
  });

  it('o cartão sem dado fica nulo, e faltando só traz o que muda um número daqui', async () => {
    await popularCenario({ saude: { aps_cobertura: null, cnes_leitos: null, fns_repasses: null } });

    const { corpo } = await pedir();

    expect(corpo.aps).toBeNull();
    expect(corpo.faltando).toEqual(['aps_cobertura']);
  });

  it('sem coleta nenhuma, disponivel é falso', async () => {
    await popularCenario({ siconfiFuncoes: [] });

    const { corpo } = await pedir();

    expect(corpo).toMatchObject({ disponivel: false, minimo: null, mortalidade: null });
  });
});
