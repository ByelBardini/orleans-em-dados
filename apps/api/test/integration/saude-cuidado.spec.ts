import type { FastifyInstance } from 'fastify';
import { saudeCuidadoSchema } from '@orleans-em-dados/contracts';
import { pool } from '@orleans-em-dados/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { popularCenario } from '../../../../packages/importadores/fixtures/src/banco-de-teste';
import { criarApp } from '../../src/app';

let app: FastifyInstance;

const pedir = async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/saude/cuidado' });
  return { status: resposta.statusCode, corpo: saudeCuidadoSchema.parse(resposta.json()) };
};

beforeAll(() => {
  app = criarApp();
});
beforeEach(() => popularCenario({ saude: {} }));
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('GET /api/saude/cuidado', () => {
  it('os nascimentos saem em percentual por lugar, com as contagens de Orleans ao lado', async () => {
    const { status, corpo } = await pedir();

    expect(status).toBe(200);
    expect(corpo.faltando).toEqual([]);
    expect(corpo.nascimentos?.anos.find((a) => a.ano === 2024)).toEqual({
      ano: 2024,
      preliminar: false,
      nascidos: { orleans: 340, regiao: 5400, santaCatarina: 94000, brasil: 2300000 },
      consultas7: { orleans: 80, regiao: 80, santaCatarina: 80, brasil: 80 },
      cesareas: { orleans: 60, regiao: 60, santaCatarina: 60, brasil: 60 },
      maesAdolescentes: { orleans: 10, regiao: 10, santaCatarina: 10, brasil: 10 },
      baixoPeso: { orleans: 10, regiao: 10, santaCatarina: 10, brasil: 10 },
      deOrleans: { consultas7: 272, cesareas: 204, maesAdolescentes: 34, baixoPeso: 34 },
    });
    expect(corpo.nascimentos?.anos.find((a) => a.ano === 2025)?.preliminar).toBe(true);
  });

  it('a mortalidade abre na janela de 5 anos, com óbitos e nascidos somados, e traz o ano a ano', async () => {
    const { corpo } = await pedir();

    expect(corpo.mortalidade?.janela).toEqual({
      de: 2021,
      ate: 2025,
      obitos: 14,
      nascidos: 1580,
      taxa: 8.86,
      preliminar: true,
    });
    expect(corpo.mortalidade?.janelaPorLugar.regiao).toBe(8.53);
    expect(corpo.mortalidade?.anos.find((a) => a.ano === 2024)).toEqual({
      ano: 2024,
      obitos: 5,
      nascidos: 340,
      taxa: 14.71,
      preliminar: false,
    });
  });

  it('a taxa do IBGE do último ano com as duas fontes fica ao lado, igual à conta', async () => {
    const { corpo } = await pedir();

    expect(corpo.mortalidade).toMatchObject({ ibge: { ano: 2024, taxa: 14.71 }, difereDoIbge: false });
  });

  it('sem a coleta do IBGE, a checagem fica nula e não entra em faltando', async () => {
    await popularCenario({ saude: { ibge_saude: null } });

    const { corpo } = await pedir();

    expect(corpo.mortalidade).toMatchObject({ ibge: null, difereDoIbge: null });
    expect(corpo.faltando).toEqual([]);
  });

  it('a atenção primária traz a última competência, com o lugar sem dado nulo', async () => {
    const { corpo } = await pedir();

    expect(corpo.aps).toMatchObject({
      competencia: '2025-09',
      cobertura: { orleans: 125, regiao: null, santaCatarina: 110, brasil: 98 },
      capacidade: 30000,
      populacao: 24000,
      esf: 9,
      eap: 0,
      serie: [
        { competencia: '2024-12', cobertura: 120.5 },
        { competencia: '2025-09', cobertura: 125 },
      ],
    });
  });

  it('os leitos são os da última competência', async () => {
    const { corpo } = await pedir();

    expect(corpo.leitos).toMatchObject({
      competencia: '2025-10',
      existentes: { orleans: 52, regiao: 900, santaCatarina: 20000, brasil: null },
      sus: { orleans: 31, regiao: 600, santaCatarina: 15000, brasil: null },
    });
  });

  it('as internações de residentes saem por ano, e por mil moradores com o divisor do IBGE', async () => {
    const { corpo } = await pedir();

    expect(corpo.internacoes?.anos.find((a) => a.ano === 2025)).toEqual({
      ano: 2025,
      internacoes: { orleans: 2420, regiao: 40000, santaCatarina: 500000, brasil: null },
      porMilMoradores: 100,
      populacao: 24200,
    });
  });

  it('o plano de saúde divide os beneficiários pelos moradores do IBGE', async () => {
    const { corpo } = await pedir();

    expect(corpo.plano).toMatchObject({
      ano: 2026,
      assistenciaMedica: 4880,
      odontologico: 400,
      populacao: 24400,
      percentual: 20,
    });
  });

  it('a consulta sem coleta deixa o bloco nulo e entra em faltando', async () => {
    await popularCenario({ saude: { cnes_leitos: null } });

    const { corpo } = await pedir();

    expect(corpo.leitos).toBeNull();
    expect(corpo.faltando).toEqual(['cnes_leitos']);
  });

  it('sem coleta nenhuma responde 200 com disponivel falso', async () => {
    await popularCenario();

    const { status, corpo } = await pedir();

    expect(status).toBe(200);
    expect(corpo).toMatchObject({ disponivel: false, nascimentos: null, mortalidade: null, aps: null });
  });
});

describe('GET /api/saude/cuidado.csv', () => {
  it('sai em formato longo, com o dado preliminar na coluna própria', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/api/saude/cuidado.csv' });
    const linhas = resposta.body.split('\r\n');

    expect(resposta.statusCode).toBe(200);
    expect(linhas[0]).toBe('﻿Indicador;Lugar;Recorte;Ano;Valor;Unidade;Preliminar;Fonte');
    expect(linhas.some((l) => l.startsWith('nascidos_vivos;Orleans;;2025;280;pessoas;sim;'))).toBe(true);
    expect(linhas.some((l) => l.startsWith('nascidos_vivos;Orleans;;2024;340;pessoas;;'))).toBe(true);
  });
});
