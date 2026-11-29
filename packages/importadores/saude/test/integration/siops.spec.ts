import { pool } from '@orleans-em-dados/db';
import { executar, RepositorioDeLotesPostgres } from '@orleans-em-dados/importador-nucleo';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarImportadorSiops } from '../../src/siops/importador';
import { demonstrativoDesde2020 } from '../support/siops';
import { ClienteSiopsFake } from '../support/siops-fake';

const rodar = (html: (ano: number) => string, ano = 2024) =>
  executar(
    criarImportadorSiops({ cliente: new ClienteSiopsFake(html) }),
    ano,
    { repositorio: new RepositorioDeLotesPostgres(), relogio: () => new Date('2026-11-28T07:00:00.000Z') },
    ['siops_demonstrativo'],
  );

const indicePublicado = async () =>
  (
    await pool.query(
      `SELECT ano, id_externo, valor, percentual FROM saude_financas_publicadas
       WHERE indicador = 'indice_saude' ORDER BY ano`,
    )
  ).rows;

beforeEach(() => pool.query('TRUNCATE coletas, execucoes RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

describe('importador do SIOPS sobre o Postgres', () => {
  it('demonstrativo aprovado aparece em saude_financas_publicadas, com valor e percentual exatos', async () => {
    const resultado = await rodar((ano) => demonstrativoDesde2020({ ano }));

    expect(resultado.consultas[0]!.status).toBe('publicada');
    expect(await indicePublicado()).toEqual([
      { ano: 2024, id_externo: '4211702::indice_saude:2024', valor: 10500000, percentual: 21 },
    ]);
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM saude_financas_publicadas WHERE ano = 2024`);
    expect(rows[0].n).toBe(17);
  });

  it('demonstrativo incoerente é rejeitado e a publicação anterior fica', async () => {
    await rodar((ano) => demonstrativoDesde2020({ ano }));

    const resultado = await rodar((ano) => demonstrativoDesde2020({ ano }).replaceAll('>21,00<', '>25,00<'));

    expect(resultado.consultas[0]!.status).toBe('rejeitada');
    expect((await indicePublicado()).map((l) => l.percentual)).toEqual([21]);
  });
});
