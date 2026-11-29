import { pool } from '@orleans-em-dados/db';
import { executar, RepositorioDeLotesPostgres } from '@orleans-em-dados/importador-nucleo';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { TabelaTabnet } from '../../src/tabnet';
import {
  campo,
  ClienteDatasusFake,
  filtroDoPedido,
  formularioTabnet,
  tabelaDeAnos,
  type PedidoAoDatasus,
} from '../support/datasus';

const FORMULARIOS = {
  'sinasc/cnv/nvsc': formularioTabnet({ arquivos: [['nvsc24.dbf', '2024']] }),
  'sinasc/cnv/nvuf': formularioTabnet({ arquivos: [['nvuf24.dbf', '2024']], filtros: [] }),
};

const resposta =
  (total: string) =>
  (pedido: PedidoAoDatasus): TabelaTabnet => {
    const filtro = filtroDoPedido(pedido);
    const filtros: Record<string, string> =
      filtro?.[1] === '176'
        ? { Município: '421170 ORLEANS' }
        : filtro
          ? { 'Região de Saúde (CIR)': '42015 Carbonífera' }
          : {};
    return tabelaDeAnos([String(campo(pedido, 'Coluna'))], [['2024', total, total]], { filtros });
  };

const rodar = (total: string) =>
  executar(
    criarImportadorDatasus({ cliente: new ClienteDatasusFake(FORMULARIOS, resposta(total)) }),
    2026,
    { repositorio: new RepositorioDeLotesPostgres(), relogio: () => new Date('2026-11-30T09:00:00.000Z') },
    ['datasus_nascimentos'],
  );

const nascidosDeOrleans = async () =>
  (
    await pool.query(
      `SELECT ano, periodo, valor, preliminar FROM saude_valores_publicados
       WHERE indicador = 'nascidos_vivos' AND lugar = '4211702' AND recorte = ''`,
    )
  ).rows;

beforeEach(() => pool.query('TRUNCATE coletas, execucoes RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

describe('importador do DATASUS sobre o Postgres', () => {
  it('a série de nascimentos é publicada no lote do ano da coleta', async () => {
    const resultado = await rodar('100');

    expect(resultado.consultas[0]!.status).toBe('publicada');
    expect(await nascidosDeOrleans()).toEqual([{ ano: 2026, periodo: '2024', valor: 100, preliminar: false }]);
  });

  it('nova coleta com outro número troca a publicação', async () => {
    await rodar('100');

    await rodar('101');

    expect((await nascidosDeOrleans()).map((l) => l.valor)).toEqual([101]);
  });
});
