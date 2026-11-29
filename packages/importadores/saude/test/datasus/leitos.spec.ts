import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { LinhaDeValor } from '../../src/linhas';
import type { TabelaTabnet } from '../../src/tabnet';
import { campo, ClienteDatasusFake, filtroDoPedido, formularioTabnet, type PedidoAoDatasus } from '../support/datasus';

const MENSAIS: [string, string][] = [
  ['ltsc2510.dbf', 'Out/2025'],
  ['ltsc2509.dbf', 'Set/2025'],
  ['ltsc2412.dbf', 'Dez/2024'],
  ['ltsc2411.dbf', 'Nov/2024'],
  ['ltsc1912.dbf', 'Dez/2019'],
];

const FORMULARIOS = { 'cnes/cnv/leiintsc': formularioTabnet({ arquivos: MENSAIS }) };

const FILTROS: Record<string, Record<string, string>> = {
  '176': { Município: '421170 ORLEANS' },
  '15': { 'Região de Saúde (CIR)': '42015 Carbonífera' },
};

// Duas colunas, uma por incremento, sem Total. Valores fictícios.
const resposta = (pedido: PedidoAoDatasus): TabelaTabnet => ({
  cabecalho: ['Ano/mês compet.', 'Qtd existente', 'Qtd SUS'],
  linhas: [
    { rotulo: '2024/Dez', valores: ['50', '30'] },
    { rotulo: '2025/Out', valores: ['52', '31'] },
  ],
  filtros: FILTROS[filtroDoPedido(pedido)?.[1] ?? ''] ?? {},
  finaisAte: null,
});

async function rodar() {
  const cliente = new ClienteDatasusFake(FORMULARIOS, resposta);
  const consulta = criarImportadorDatasus({ cliente }).consultas.find(
    (c) => c.chave === 'cnes_leitos',
  )! as ConsultaImportada<LinhaDeValor>;
  const coleta = await consulta.coletar({ ano: 2026 });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { cliente, consulta, coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

describe('consulta cnes_leitos', () => {
  it('usa o id e a chave do catálogo', async () => {
    const { consulta } = await rodar();

    expect([consulta.id, consulta.chave]).toEqual([900705, 'cnes_leitos']);
  });

  it('pede dezembro de cada ano desde 2020 e a competência mais recente, com os dois incrementos', async () => {
    const { cliente } = await rodar();

    const [pedido] = cliente.pedidos;
    expect(pedido!.campos.filter(([n]) => n === 'Arquivos').map(([, v]) => v)).toEqual([
      'ltsc2510.dbf',
      'ltsc2412.dbf',
    ]);
    expect(pedido!.campos.filter(([n]) => n === 'Incremento').map(([, v]) => v)).toEqual(['Qtd_existente', 'Qtd_SUS']);
    expect(campo(pedido!, 'Linha')).toBe('Ano/mês_compet.');
  });

  it('grava os leitos existentes e os do SUS por competência, em Orleans, na região e em SC', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(
      linhas.filter((l) => l.lugar === '4211702').map((l) => [l.periodo, l.recorte, l.valor, l.unidade, l.preliminar]),
    ).toEqual([
      ['2024-12', 'existentes', '50', 'leitos', false],
      ['2024-12', 'sus', '30', 'leitos', false],
      ['2025-10', 'existentes', '52', 'leitos', false],
      ['2025-10', 'sus', '31', 'leitos', false],
    ]);
    expect(new Set(linhas.map((l) => l.lugar))).toEqual(new Set(['4211702', 'rs42015', '42']));
  });

  it('leitos do SUS acima dos existentes são erro da validação', async () => {
    const { consulta, coleta, linhas } = await rodar();
    const trocadas = linhas.map((l) =>
      l.lugar === '4211702' && l.periodo === '2025-10' && l.recorte === 'sus' ? { ...l, valor: '60' } : l,
    );

    expect(consulta.validar(coleta, trocadas).erros).toEqual(['4211702, 2025-10: 60 leitos do SUS e 52 existentes']);
  });
});
