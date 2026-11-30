import type { FastifyInstance } from 'fastify';
import { saudeDinheiroSchema } from '@orleans-em-dados/contracts';
import { pool } from '@orleans-em-dados/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { popularCenario } from '../../../../packages/importadores/fixtures/src/banco-de-teste';
import { siconfiSaude, siopsDemonstrativo } from '../../../../packages/importadores/fixtures/src/saude';
import { despesa, ibgeIpca, siconfiFuncoes, snapshot } from '../../../../packages/importadores/fixtures/src/snapshots';
import { criarApp } from '../../src/app';

let app: FastifyInstance;

const pedir = async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/saude/dinheiro' });
  return { status: resposta.statusCode, corpo: saudeDinheiroSchema.parse(resposta.json()) };
};

const baixarCsv = async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/saude/dinheiro.csv' });
  return { status: resposta.statusCode, tipo: resposta.headers['content-type'], linhas: resposta.body.split('\r\n') };
};

type Valores = [empenhado: string, liquidado: string, pago: string];

// A função 10 troca de valor e a linha de total acompanha: a DCA das fixtures fecha a soma das funções.
const DCA_DA_SAUDE = siconfiFuncoes({
  contas: {
    'Despesas Exceto Intraorçamentárias': ['2705000.00', '2565000.00', '2520000.00'],
    '10 - Saúde': ['2500000.00', '2420000.00', '2400000.00'],
    '10.301 - Atenção Básica': ['1500000.00', '1452000.00', '1440000.00'],
    '10.302 - Assistência Hospitalar e Ambulatorial': ['1000000.00', '968000.00', '960000.00'],
  } satisfies Record<string, Valores>,
});

const acao = (id: string, nome: string, natureza: string, valores: [number, number, number]) =>
  despesa(`319:${id}`, natureza, { numero: id, nome }, 0, ...valores);

const ACOES_DO_FMS = snapshot(57170, [
  acao('2010', 'Manutenção da Secretaria de Saúde', '31901100000000', [1500000, 1452000, 1440000]),
  acao('2011', 'Manutenção do Bloco de Atenção Básica', '33903000000000', [1000000, 968000, 960000]),
]);

const COMPLETO = { saude: {}, siconfiFuncoes: [DCA_DA_SAUDE], despesas: ACOES_DO_FMS };

beforeAll(() => {
  app = criarApp();
});
beforeEach(() => popularCenario(COMPLETO));
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('GET /api/saude/dinheiro', () => {
  it('o índice traz o percentual e o aplicado do SIOPS, o mínimo de 15%, o mínimo em reais e o SICONFI conferido', async () => {
    const { status, corpo } = await pedir();

    expect(status).toBe(200);
    expect(corpo.disponivel).toBe(true);
    expect(corpo.indice?.anos.at(-1)).toEqual({
      ano: 2025,
      percentual: 21,
      aplicado: 10500000,
      minimo: 15,
      minimoExigido: 7500000,
      receitaImpostos: 50000000,
      siconfi: { percentual: 21, valor: 10500000 },
      conferencia: 'conferido',
    });
    expect(corpo.indice?.anos.map((a) => a.ano)).toEqual([2024, 2025]);
  });

  it('o gasto da função 10 traz as etapas, o morador, a participação, as subfunções e a conferência com a Betha', async () => {
    const { corpo } = await pedir();

    expect(corpo.gasto?.anos).toEqual([
      {
        ano: 2025,
        empenhado: 2500000,
        liquidado: 2420000,
        pago: 2400000,
        conferencia: 'conferido',
        divisor: { ano: 2025, populacao: 24200, tipo: 'estimativa' },
        porMorador: 100,
        corrigido: null,
        participacao: 95.3,
        subfuncoes: [
          { codigo: '10.301', nome: 'Atenção Básica', liquidado: 1452000, percentual: 60 },
          { codigo: '10.302', nome: 'Assistência Hospitalar e Ambulatorial', liquidado: 968000, percentual: 40 },
        ],
      },
    ]);
  });

  it('de onde vem separa os recursos próprios do custeado com outros recursos, e as transferências por origem', async () => {
    const { corpo } = await pedir();

    expect(corpo.deOndeVem?.anos.at(-1)).toEqual({
      ano: 2025,
      despesaTotal: 17500000,
      proprios: 10500000,
      outrosRecursos: 7000000,
      transferencias: { total: 8000000, uniao: 6000000, estado: 1900000, outras: 100000 },
    });
  });

  it('os indicadores do SIOPS comparam Orleans e Santa Catarina', async () => {
    const { corpo } = await pedir();

    expect(corpo.indicadores?.anos.at(-1)).toMatchObject({
      ano: 2025,
      despesaPorHabitante: { orleans: 1500, santaCatarina: 1600 },
      recursosProprios: { orleans: 21, santaCatarina: 23 },
    });
  });

  it('o FNS sai por bloco, com os grupos', async () => {
    const { corpo } = await pedir();

    expect(corpo.fns?.anos.at(-1)).toEqual({
      ano: 2025,
      blocos: [
        {
          bloco: 'manutencao',
          bruto: 1500,
          desconto: 100,
          liquido: 1400,
          grupos: [
            { grupo: 'atencao_primaria', bruto: 1000, desconto: 0, liquido: 1000 },
            { grupo: 'mac', bruto: 500, desconto: 100, liquido: 400 },
          ],
        },
      ],
    });
  });

  it('as ações do FMS saem por ação e por natureza, com o total conferido', async () => {
    const { corpo } = await pedir();

    expect(corpo.acoes?.anos).toEqual([
      {
        ano: 2025,
        total: 2420000,
        totalConferido: true,
        acoes: [
          { nome: 'Manutenção da Secretaria de Saúde', liquidado: 1452000 },
          { nome: 'Manutenção do Bloco de Atenção Básica', liquidado: 968000 },
        ],
        naturezas: [
          { chave: 'pessoal', liquidado: 1452000, percentual: 60 },
          { chave: 'custeio', liquidado: 968000, percentual: 40 },
        ],
      },
    ]);
  });

  it('ano só com o SIOPS, como 2018, fica sem o SICONFI e sem conferência', async () => {
    await popularCenario({
      ...COMPLETO,
      saude: { siops_demonstrativo: [siopsDemonstrativo({ ano: 2018 })], siconfi_saude: [siconfiSaude({ ano: 2025 })] },
    });

    const { corpo } = await pedir();

    expect(corpo.indice?.anos.find((a) => a.ano === 2018)).toMatchObject({
      percentual: 21,
      siconfi: null,
      conferencia: 'sem_siconfi',
    });
  });

  it('valor do SIOPS diferente do SICONFI fica em diferença, com os dois valores', async () => {
    await popularCenario({
      ...COMPLETO,
      saude: { siconfi_saude: [siconfiSaude({ ano: 2025, indice: { valor: '10400000.00', percentual: '20.80' } })] },
    });

    const { corpo } = await pedir();

    expect(corpo.indice?.anos.find((a) => a.ano === 2025)).toMatchObject({
      aplicado: 10500000,
      siconfi: { valor: 10400000, percentual: 20.8 },
      conferencia: 'diferenca',
    });
  });

  it('o exercício corrente fica de fora', async () => {
    const corrente = new Date().getFullYear();
    await popularCenario({ ...COMPLETO, saude: { siops_demonstrativo: [siopsDemonstrativo({ ano: corrente })] } });

    const { corpo } = await pedir();

    expect(corpo.indice?.anos.map((a) => a.ano)).not.toContain(corrente);
  });

  it('sem IPCA, nada é corrigido e o IPCA não entra em faltando', async () => {
    const { corpo } = await pedir();

    expect(corpo.inflacao).toBeNull();
    expect(corpo.gasto?.anos[0]!.corrigido).toBeNull();
    expect(corpo.gasto?.crescimentoReal).toBeNull();
    expect(corpo.faltando).not.toContain('ibge_ipca');
  });

  it('com IPCA, o gasto sai corrigido para reais do ano-base', async () => {
    await popularCenario({ ...COMPLETO, ibgeIpca: ibgeIpca() });

    const { corpo } = await pedir();

    expect(corpo.inflacao).toMatchObject({ anoBase: 2025, metodo: 'ipca_medio' });
    expect(corpo.gasto?.anos[0]!.corrigido).toBe(2420000);
  });

  it('sem coleta nenhuma responde 200 com disponivel falso e o que falta', async () => {
    await popularCenario({ siconfiFuncoes: [], despesas: snapshot(57170, []) });

    const { status, corpo } = await pedir();

    expect(status).toBe(200);
    expect(corpo).toMatchObject({ disponivel: false, indice: null, gasto: null, fns: null, acoes: null });
    expect(corpo.faltando).toEqual([
      'siops_demonstrativo',
      'siconfi_saude',
      'siops_indicadores',
      'fns_repasses',
      'siconfi_funcoes',
    ]);
  });
});

describe('GET /api/saude/dinheiro.csv', () => {
  it('sai em formato longo, com o SICONFI em linha própria', async () => {
    const { status, tipo, linhas } = await baixarCsv();

    expect(status).toBe(200);
    expect(tipo).toBe('text/csv; charset=utf-8');
    expect(linhas[0]).toBe('﻿Indicador;Lugar;Recorte;Ano;Valor;Unidade;Preliminar;Fonte');
    expect(linhas).toContain('indice_saude;Orleans;;2025;21;%;;SIOPS, Demonstrativo da LRF (LC 141), 6º bimestre');
    expect(linhas).toContain('indice_saude_siconfi;Orleans;;2025;21;%;;SICONFI, RREO Anexo 14');
  });

  it('com IPCA, o gasto corrigido sai na linha gasto_saude_reais_de_<ano-base>', async () => {
    await popularCenario({ ...COMPLETO, ibgeIpca: ibgeIpca() });

    const { linhas } = await baixarCsv();

    expect(linhas.some((l) => l.startsWith('gasto_saude_reais_de_2025;Orleans;;2025;2420000;R$'))).toBe(true);
  });
});
