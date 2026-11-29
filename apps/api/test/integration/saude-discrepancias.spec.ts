import type { FastifyInstance } from 'fastify';
import { saudeDiscrepanciasSchema } from '@orleans-em-dados/contracts';
import { pool } from '@orleans-em-dados/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { popularCenario } from '../../../../packages/importadores/fixtures/src/banco-de-teste';
import { ibgeSaude, siconfiSaude, siopsDemonstrativo } from '../../../../packages/importadores/fixtures/src/saude';
import { despesa, siconfiFuncoes, snapshot } from '../../../../packages/importadores/fixtures/src/snapshots';
import { criarApp } from '../../src/app';

let app: FastifyInstance;

const pedir = async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/saude/discrepancias' });
  return { status: resposta.statusCode, corpo: saudeDiscrepanciasSchema.parse(resposta.json()) };
};

const grupo = (corpo: Awaited<ReturnType<typeof pedir>>['corpo'], id: string) => corpo.grupos.find((g) => g.id === id);

// A DCA das fixtures tem 15.000,00 empenhados na função 10; o demonstrativo fictício, 17.500.000,00 de despesa total.
const FMS_IGUAL_A_DCA = snapshot(57170, [
  despesa('319:1', '33903000000000', { numero: '2010', nome: 'Manutenção da Secretaria de Saúde' }, 0, 15000, 0, 0),
]);

beforeAll(() => {
  app = criarApp();
});
beforeEach(() => popularCenario({ saude: {}, despesas: FMS_IGUAL_A_DCA }));
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('GET /api/saude/discrepancias', () => {
  it('SIOPS e SICONFI iguais não viram caso, e o grupo dos índices some', async () => {
    const { status, corpo } = await pedir();

    expect(status).toBe(200);
    expect(corpo.disponivel).toBe(true);
    expect(grupo(corpo, 'indices')).toBeUndefined();
    expect(grupo(corpo, 'gasto')).toBeUndefined();
  });

  it('índice com valor diferente vira caso, com a diferença em módulo e o lado maior', async () => {
    await popularCenario({
      saude: { siconfi_saude: [siconfiSaude({ indice: { valor: '10400000.00', percentual: '20.80' } })] },
      despesas: FMS_IGUAL_A_DCA,
    });

    const { corpo } = await pedir();

    expect(grupo(corpo, 'indices')).toMatchObject({
      fonteA: { coluna: 'SIOPS' },
      fonteB: { coluna: 'SICONFI' },
      casos: [
        {
          ano: 2025,
          item: 'Aplicado em saúde',
          a: { valor: 10500000, percentual: 21 },
          b: { valor: 10400000, percentual: 20.8 },
          diferenca: 100000,
          maior: 'a',
          nota: null,
        },
      ],
    });
  });

  it('função 10 diferente das ações do FMS vira um caso por etapa que difere', async () => {
    await popularCenario({
      saude: {},
      despesas: snapshot(57170, [
        despesa('728:1', '33903000000000', { numero: '54', nome: 'Manutenção do Ensino Fundamental' }, 0, 1, 1, 1),
      ]),
    });

    const { corpo } = await pedir();

    expect(grupo(corpo, 'gasto')?.casos).toEqual([
      {
        ano: 2025,
        item: 'Empenhado',
        a: { valor: 15000, percentual: null },
        b: { valor: 0, percentual: null },
        diferenca: 15000,
        maior: 'a',
        nota: null,
      },
    ]);
  });

  it('a despesa total do SIOPS e a função 10 ficam lado a lado no grupo do total, nunca somadas', async () => {
    const { corpo } = await pedir();

    expect(grupo(corpo, 'total')?.casos.find((c) => c.ano === 2025)).toEqual({
      ano: 2025,
      item: 'Despesa total com saúde (empenhada)',
      a: { valor: 17500000, percentual: null },
      b: { valor: 15000, percentual: null },
      diferenca: 17485000,
      maior: 'a',
      nota: null,
    });
  });

  it('ano só com uma das fontes fica de fora', async () => {
    const { corpo } = await pedir();

    expect(grupo(corpo, 'total')?.casos.map((c) => c.ano)).toEqual([2025]);
  });

  it('valor nulo de um lado vira caso sem diferença, com a nota', async () => {
    const semValor = siopsDemonstrativo();
    for (const r of semValor.registros) if (r.indicador === 'despesa_total') r.valor = null;
    await popularCenario({ saude: { siops_demonstrativo: [semValor] }, despesas: FMS_IGUAL_A_DCA });

    const { corpo } = await pedir();

    expect(grupo(corpo, 'total')?.casos[0]).toMatchObject({
      a: { valor: null },
      diferenca: null,
      maior: null,
      nota: 'Sem valor para comparar em uma das fontes.',
    });
  });

  it('a taxa de mortalidade do DATASUS diferente da do IBGE vira caso, sem selo de conferido', async () => {
    await popularCenario({
      saude: { ibge_saude: [ibgeSaude({ taxas: { 2023: '3.03', 2024: '15.00' } })] },
      despesas: FMS_IGUAL_A_DCA,
    });

    const { corpo } = await pedir();

    expect(grupo(corpo, 'mortalidade')).toMatchObject({
      fonteA: { coluna: 'DATASUS' },
      fonteB: { coluna: 'IBGE' },
      casos: [
        {
          ano: 2024,
          item: 'Mortalidade infantil, por mil nascidos vivos',
          a: { valor: 14.71, percentual: null },
          b: { valor: 15, percentual: null },
          diferenca: 0.29,
          maior: 'b',
          nota: null,
        },
      ],
    });
  });

  it('com a taxa igual à do IBGE, o grupo da mortalidade some', async () => {
    const { corpo } = await pedir();

    expect(grupo(corpo, 'mortalidade')).toBeUndefined();
  });

  it('sem nenhuma das fontes, disponivel é falso, sem grupos', async () => {
    await popularCenario({ siconfiFuncoes: [] });

    const { corpo } = await pedir();

    expect(corpo).toEqual({
      disponivel: false,
      faltando: ['siops_demonstrativo', 'siconfi_saude', 'siconfi_funcoes'],
      grupos: [],
    });
  });

  it('a DCA sozinha não tem par para comparar: disponível, sem grupos de índice nem de total', async () => {
    await popularCenario({ siconfiFuncoes: [siconfiFuncoes()], despesas: FMS_IGUAL_A_DCA });

    const { corpo } = await pedir();

    expect(corpo.grupos).toEqual([]);
  });
});
