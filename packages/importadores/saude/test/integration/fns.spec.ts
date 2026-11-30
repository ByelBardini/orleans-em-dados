import { pool } from '@orleans-em-dados/db';
import { executar, RepositorioDeLotesPostgres } from '@orleans-em-dados/importador-nucleo';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { RespostaDoFns } from '../../src/fns/cliente';
import { criarImportadorFns } from '../../src/fns/importador';
import { ClienteFnsFake, respostaDoFns } from '../support/fns';

const rodar = (resposta: (ano: number) => RespostaDoFns = respostaDoFns) =>
  executar(criarImportadorFns({ cliente: new ClienteFnsFake(resposta) }), 2024, {
    repositorio: new RepositorioDeLotesPostgres(),
    relogio: () => new Date('2026-11-28T08:00:00.000Z'),
  });

const atencaoPrimaria = async () =>
  (
    await pool.query(
      `SELECT valor FROM saude_financas_publicadas
       WHERE indicador = 'repasse_fns' AND recorte = 'manutencao:atencao_primaria:liquido'`,
    )
  ).rows;

beforeEach(() => pool.query('TRUNCATE coletas, execucoes RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

describe('importador do FNS sobre o Postgres', () => {
  it('repasses aprovados aparecem em saude_financas_publicadas', async () => {
    const resultado = await rodar();

    expect(resultado.consultas[0]!.status).toBe('publicada');
    expect(await atencaoPrimaria()).toEqual([{ valor: 1000.25 }]);
  });

  it('grupos que não fecham com o bloco rejeitam o lote e a publicação anterior fica', async () => {
    await rodar();

    const resultado = await rodar(() => {
      const r = respostaDoFns();
      r.resultado[0]!.repasses[0]!.vlTotal = 9999;
      return r;
    });

    expect(resultado.consultas[0]!.status).toBe('rejeitada');
    expect(await atencaoPrimaria()).toEqual([{ valor: 1000.25 }]);
  });
});
