import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import type { ClienteAps, PedidoDaAps } from '../../src/datasus/aps';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { LinhaDeValor } from '../../src/linhas';
import { ClienteDatasusFake } from '../support/datasus';

// Uma linha por competência, no formato da API; valores fictícios.
const linhaDaAps = (nuComp: string, campos: Record<string, unknown> = {}) => ({
  nuComp,
  coUfIbge: '42',
  coMunicipioIbge: '421170',
  qtPopulacao: 24000,
  qtEsf: 8,
  qtEap30: 1,
  qtEap20: 0,
  qtCapacidadeEquipe: 30000,
  qtCobertura: 125,
  ...campos,
});

class ClienteApsFake implements ClienteAps {
  pedidos: PedidoDaAps[] = [];
  constructor(private resposta: (pedido: PedidoDaAps) => unknown) {}
  async cobertura(pedido: PedidoDaAps) {
    this.pedidos.push(pedido);
    return this.resposta(pedido);
  }
}

const respostaPadrao = (pedido: PedidoDaAps) =>
  pedido.unidadeGeografica === 'MUNICIPIO'
    ? [linhaDaAps('12/2024'), linhaDaAps('09/2025', { qtEsf: 9, qtCobertura: 128.7, qtCapacidadeEquipe: 31500 })]
    : [linhaDaAps('09/2025', { coMunicipioIbge: undefined, qtCobertura: 98.5 })];

async function rodar(resposta: (pedido: PedidoDaAps) => unknown = respostaPadrao) {
  const aps = new ClienteApsFake(resposta);
  const consulta = criarImportadorDatasus({
    cliente: new ClienteDatasusFake({}, () => {
      throw new Error('sem TabNet aqui');
    }),
    aps,
    agora: () => new Date('2025-10-15T12:00:00.000Z'),
  }).consultas.find((c) => c.chave === 'aps_cobertura')! as ConsultaImportada<LinhaDeValor>;
  const coleta = await consulta.coletar({ ano: 2025 });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { aps, consulta, coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

const de = (linhas: LinhaDeValor[], lugar: string, indicador: string, periodo: string, recorte = '') =>
  linhas.find((l) => l.lugar === lugar && l.indicador === indicador && l.periodo === periodo && l.recorte === recorte);

describe('consulta aps_cobertura', () => {
  it('usa o id e a chave do catálogo', async () => {
    const { consulta } = await rodar();

    expect([consulta.id, consulta.chave]).toEqual([900703, 'aps_cobertura']);
  });

  it('pede de 01/2021 até o mês corrente, para Orleans, SC e o Brasil (a API não tem região de saúde)', async () => {
    const { aps } = await rodar();

    expect(aps.pedidos).toEqual([
      {
        unidadeGeografica: 'MUNICIPIO',
        coUf: '42',
        coMunicipio: '421170',
        nuCompInicio: '202101',
        nuCompFim: '202510',
      },
      { unidadeGeografica: 'UF', coUf: '42', nuCompInicio: '202101', nuCompFim: '202510' },
      { unidadeGeografica: 'BRASIL', nuCompInicio: '202101', nuCompFim: '202510' },
    ]);
  });

  it('grava cobertura, capacidade, população e equipes por competência', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(de(linhas, '4211702', 'aps_cobertura', '2025-09')).toEqual({
      idExterno: '4211702::aps_cobertura:2025-09',
      periodo: '2025-09',
      indicador: 'aps_cobertura',
      lugar: '4211702',
      recorte: '',
      valor: '128.7',
      texto: null,
      unidade: '%',
      preliminar: false,
    });
    expect(de(linhas, '4211702', 'aps_capacidade', '2025-09')?.valor).toBe('31500');
    expect(de(linhas, '4211702', 'aps_populacao', '2025-09')?.valor).toBe('24000');
    expect(de(linhas, '4211702', 'aps_equipes', '2025-09', 'esf')?.valor).toBe('9');
    expect(de(linhas, '4211702', 'aps_equipes', '2025-09', 'eap')?.valor).toBe('1');
    expect(de(linhas, '42', 'aps_cobertura', '2025-09')?.valor).toBe('98.5');
  });

  it('cobertura acima de 100% é gravada como vem: é capacidade ÷ população', async () => {
    const { linhas } = await rodar();

    expect(Number(de(linhas, '4211702', 'aps_cobertura', '2025-09')?.valor)).toBeGreaterThan(100);
  });

  it('competência sem o número fica nula', async () => {
    const semCobertura = (pedido: PedidoDaAps) =>
      pedido.unidadeGeografica === 'MUNICIPIO' ? [linhaDaAps('09/2025', { qtCobertura: null })] : [];

    const { linhas } = await rodar(semCobertura);

    expect(de(linhas, '4211702', 'aps_cobertura', '2025-09')?.valor).toBeNull();
  });

  it('linha de município que não é Orleans é erro da coleta', async () => {
    const outro = (pedido: PedidoDaAps) =>
      pedido.unidadeGeografica === 'MUNICIPIO' ? [linhaDaAps('09/2025', { coMunicipioIbge: '420460' })] : [];

    const { coleta } = await rodar(outro);

    expect(coleta.erros).toContain('APS: linha do município 420460, esperado 421170');
  });

  it('resposta que não é lista é erro da coleta', async () => {
    const { coleta } = await rodar(() => ({ erro: 'Falha interna' }));

    expect(coleta.erros).toContain('APS: a resposta de MUNICIPIO não é uma lista');
  });
});
