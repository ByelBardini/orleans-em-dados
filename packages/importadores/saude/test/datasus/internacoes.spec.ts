import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { LinhaDeValor } from '../../src/linhas';
import type { TabelaTabnet } from '../../src/tabnet';
import { campo, ClienteDatasusFake, filtroDoPedido, formularioTabnet, type PedidoAoDatasus } from '../support/datasus';

const FORMULARIOS = {
  'sih/cnv/nrsc': formularioTabnet({
    arquivos: [
      ['nrsc2502.dbf', 'Fev/2025'],
      ['nrsc2501.dbf', 'Jan/2025'],
      ['nrsc2412.dbf', 'Dez/2024'],
      ['nrsc1912.dbf', 'Dez/2019'],
    ],
  }),
};

const FILTROS: Record<string, Record<string, string>> = {
  '176': { Município: '421170 ORLEANS' },
  '15': { 'Região de Saúde (CIR)': '42015 Carbonífera' },
};

const resposta = (pedido: PedidoAoDatasus): TabelaTabnet => ({
  cabecalho: ['Ano processamento', 'Internações'],
  linhas: [
    { rotulo: '2024', valores: ['120'] },
    { rotulo: '2025', valores: ['250'] },
  ],
  filtros: FILTROS[filtroDoPedido(pedido)?.[1] ?? ''] ?? {},
  finaisAte: null,
});

async function rodar() {
  const cliente = new ClienteDatasusFake(FORMULARIOS, resposta);
  const consulta = criarImportadorDatasus({ cliente }).consultas.find(
    (c) => c.chave === 'sih_internacoes',
  )! as ConsultaImportada<LinhaDeValor>;
  const coleta = await consulta.coletar({ ano: 2026 });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { cliente, consulta, linhas, validacao: consulta.validar(coleta, linhas) };
}

describe('consulta sih_internacoes', () => {
  it('usa o id e a chave do catálogo', async () => {
    const { consulta } = await rodar();

    expect([consulta.id, consulta.chave]).toEqual([900706, 'sih_internacoes']);
  });

  it('pede a base por residência, com todos os meses desde 2020 e o ano de processamento na linha', async () => {
    const { cliente } = await rodar();

    const [pedido] = cliente.pedidos;
    expect(cliente.pedidos.every((p) => p.def === 'sih/cnv/nrsc')).toBe(true);
    expect(campo(pedido!, 'Linha')).toBe('Ano_processamento');
    expect(campo(pedido!, 'Incremento')).toBe('Internações');
    expect(pedido!.campos.filter(([n]) => n === 'Arquivos').map(([, v]) => v)).toEqual([
      'nrsc2502.dbf',
      'nrsc2501.dbf',
      'nrsc2412.dbf',
    ]);
  });

  it('grava as internações de residentes por ano, sem a visão por local de internação', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(
      linhas.filter((l) => l.lugar === '4211702').map((l) => [l.periodo, l.indicador, l.valor, l.unidade]),
    ).toEqual([
      ['2024', 'internacoes', '120', 'internações'],
      ['2025', 'internacoes', '250', 'internações'],
    ]);
  });
});
