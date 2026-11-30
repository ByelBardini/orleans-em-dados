import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { LinhaDeValor } from '../../src/linhas';
import type { TabelaTabnet } from '../../src/tabnet';
import { campo, ClienteDatasusFake, filtroDoPedido, formularioTabnet, type PedidoAoDatasus } from '../support/datasus';

const FORMULARIOS = {
  'sim/cnv/inf10sc': formularioTabnet({
    arquivos: [
      ['infsc25.dbf', '2025'],
      ['infsc24.dbf', '2024'],
      ['infsc23.dbf', '2023'],
    ],
    filtros: ['SMunicípio', 'SRegião_de_Saúde_(CIR)', 'SSexo', 'SCor/raça', 'SCapítulo_CID-10'],
  }),
  'sim/cnv/inf10uf': formularioTabnet({
    arquivos: [
      ['infuf25.dbf', '2025'],
      ['infuf24.dbf', '2024'],
      ['infuf23.dbf', '2023'],
    ],
    filtros: ['SUnidade_da_Federação', 'SSexo'],
  }),
};

const FILTRO_DO_LUGAR: Record<string, Record<string, string>> = {
  '176': { Município: '421170 ORLEANS' },
  '15': { 'Região de Saúde (CIR)': '42015 Carbonífera' },
};

// Uma coluna só, a contagem, sem Total. Valores fictícios; 2023 com zero, como o TabNet devolve com as zeradas.
const tabela = (
  linhas: [string, string][],
  pedido: PedidoAoDatasus,
  finaisAte: number | null = 2024,
): TabelaTabnet => ({
  cabecalho: ['Ano do Óbito', 'Óbitos p/Residênc'],
  linhas: linhas.map(([rotulo, valor]) => ({ rotulo, valores: [valor] })),
  filtros: FILTRO_DO_LUGAR[filtroDoPedido(pedido)?.[1] ?? ''] ?? {},
  finaisAte,
});

const respostaPadrao = (pedido: PedidoAoDatasus) =>
  tabela(
    [
      ['2023', '0'],
      ['2024', '3'],
      ['2025', '2'],
    ],
    pedido,
  );

async function rodar(resposta: (pedido: PedidoAoDatasus) => TabelaTabnet = respostaPadrao) {
  const cliente = new ClienteDatasusFake(FORMULARIOS, resposta);
  const consulta = criarImportadorDatasus({ cliente }).consultas.find(
    (c) => c.chave === 'datasus_obitos_infantis',
  )! as ConsultaImportada<LinhaDeValor>;
  const coleta = await consulta.coletar({ ano: 2026 });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { cliente, consulta, coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

const de = (linhas: LinhaDeValor[], lugar: string, periodo: string) =>
  linhas.find((l) => l.lugar === lugar && l.periodo === periodo);

describe('consulta datasus_obitos_infantis', () => {
  it('usa o id e a chave do catálogo', async () => {
    const { consulta } = await rodar();

    expect([consulta.id, consulta.chave]).toEqual([900702, 'datasus_obitos_infantis']);
  });

  it('grava os óbitos de menores de 1 ano por ano e lugar, nos quatro lugares', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(de(linhas, '4211702', '2024')).toEqual({
      idExterno: '4211702::obitos_infantis:2024',
      periodo: '2024',
      indicador: 'obitos_infantis',
      lugar: '4211702',
      recorte: '',
      valor: '3',
      texto: null,
      unidade: 'pessoas',
      preliminar: false,
    });
    expect(new Set(linhas.map((l) => l.lugar))).toEqual(new Set(['4211702', 'rs42015', '42', '1']));
  });

  it('ano com zero óbito é zero, não nulo', async () => {
    const { linhas } = await rodar();

    expect(de(linhas, '4211702', '2023')?.valor).toBe('0');
  });

  it('ano pedido que o TabNet não traz fica nulo', async () => {
    const semUmAno = (pedido: PedidoAoDatasus) =>
      tabela(
        [
          ['2024', '3'],
          ['2025', '2'],
        ],
        pedido,
      );

    const { linhas } = await rodar(semUmAno);

    expect(de(linhas, '4211702', '2023')?.valor).toBeNull();
  });

  it('o ano depois do último dado final é preliminar', async () => {
    const { linhas } = await rodar();

    expect(de(linhas, '4211702', '2025')?.preliminar).toBe(true);
  });

  it('não pede recorte por sexo, raça ou causa: só o lugar é filtrado, sem coluna', async () => {
    const { cliente } = await rodar();

    for (const pedido of cliente.pedidos) {
      expect(campo(pedido, 'Coluna')).toBe('--Não-Ativa--');
      expect(
        pedido.campos.filter(([n, v]) => n.startsWith('S') && v !== 'TODAS_AS_CATEGORIAS__').length,
      ).toBeLessThanOrEqual(1);
      expect(campo(pedido, 'SSexo')).toBe('TODAS_AS_CATEGORIAS__');
    }
  });
});
