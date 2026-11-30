import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { LinhaDeValor } from '../../src/linhas';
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
  'sinasc/cnv/nvsc': formularioTabnet({
    arquivos: [
      ['nvsc25.dbf', '2025'],
      ['nvsc24.dbf', '2024'],
      ['nvsc12.dbf', '2012'],
    ],
  }),
  'sinasc/cnv/nvuf': formularioTabnet({
    arquivos: [
      ['nvuf25.dbf', '2025'],
      ['nvuf24.dbf', '2024'],
    ],
    filtros: ['SUnidade_da_Federação'],
  }),
};

// Os quadros de cada lugar, com as partes fechando no total de cada ano. Valores fictícios.
const QUADROS: Record<string, [string[], (ano: string) => (string | null)[]]> = {
  'Consult_pré-natal': [['Nenhuma', '7 ou mais consultas', 'Ignorado'], () => ['10', '80', '10', '100']],
  Tipo_de_parto: [['Vaginal', 'Cesário'], () => ['40', '60', '100']],
  Idade_da_mãe: [['15 a 19 anos', '20 a 24 anos'], () => ['10', '90', '100']],
  Peso_ao_nascer: [['1500 a 2499 g', '2500 a 2999 g', '3000 a 3999 g'], () => ['5', '25', '70', '100']],
};

const FILTRO_DO_LUGAR: Record<string, Record<string, string>> = {
  SMunicípio: { Município: '421170 ORLEANS' },
  'SRegião_de_Saúde_(CIR)': { 'Região de Saúde (CIR)': '42015 Carbonífera' },
};

const respostaPadrao = (pedido: PedidoAoDatasus): TabelaTabnet => {
  const [categorias, valores] = QUADROS[campo(pedido, 'Coluna')!]!;
  const filtro = filtroDoPedido(pedido);
  return tabelaDeAnos(
    categorias,
    ['2024', '2025'].map((ano) => [ano, ...valores(ano)] as [string, ...string[]]),
    { filtros: filtro ? (FILTRO_DO_LUGAR[filtro[0]] ?? {}) : {} },
  );
};

const consultaCom = (resposta: (pedido: PedidoAoDatasus) => TabelaTabnet = respostaPadrao) => {
  const cliente = new ClienteDatasusFake(FORMULARIOS, resposta);
  const consulta = criarImportadorDatasus({ cliente }).consultas.find((c) => c.chave === 'datasus_nascimentos')!;
  return { cliente, consulta: consulta as ConsultaImportada<LinhaDeValor> };
};

async function rodar(resposta?: (pedido: PedidoAoDatasus) => TabelaTabnet) {
  const { consulta, cliente } = consultaCom(resposta);
  const coleta = await consulta.coletar({ ano: 2026 });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { cliente, coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

const linhaDe = (linhas: LinhaDeValor[], lugar: string, recorte: string, periodo = '2024') =>
  linhas.find((l) => l.lugar === lugar && l.recorte === recorte && l.periodo === periodo);

describe('declaração do importador do DATASUS', () => {
  const importador = criarImportadorDatasus({ cliente: new ClienteDatasusFake(FORMULARIOS, respostaPadrao) });

  it('a consulta de nascimentos usa o id e a chave do catálogo, com agenda semanal', () => {
    expect([importador.id, importador.fonte, importador.agenda]).toEqual(['datasus', 'datasus', '0 9 * * 1']);
    expect(importador.consultas.map((c) => [c.id, c.chave])).toContainEqual([900701, 'datasus_nascimentos']);
  });

  it('a rodada é o ano corrente: o lote traz a série inteira', () => {
    expect(importador.anosDaRodada(new Date('2026-11-28T12:00:00.000Z'))).toEqual([2026]);
  });

  // Regressão: sem carga, o DATASUS só rodava na segunda depois do deploy, e a aba Cuidado ficava vazia (29/11/2026).
  it('a carga do histórico é o ano corrente em cada consulta: a subida do worker roda o lote, que traz a série', () => {
    const carga = importador.anosDaCarga?.(new Date('2026-11-28T12:00:00.000Z'), 10);

    expect(carga?.map((c) => c.chave)).toEqual(importador.consultas.map((c) => c.chave));
    expect(carga?.every((c) => c.anos.length === 1 && c.anos[0] === 2026)).toBe(true);
  });
});

describe('consulta datasus_nascimentos', () => {
  it('pede cada quadro com o ano na linha, os arquivos de 2013 em diante e as linhas zeradas', async () => {
    const { cliente } = await rodar();

    const deOrleans = cliente.pedidos.filter((p) => filtroDoPedido(p)?.[1] === '176');
    expect(deOrleans.map((p) => campo(p, 'Coluna'))).toEqual([
      'Consult_pré-natal',
      'Tipo_de_parto',
      'Idade_da_mãe',
      'Peso_ao_nascer',
    ]);
    const [primeiro] = deOrleans;
    expect(campo(primeiro!, 'Linha')).toBe('Ano_do_nascimento');
    expect(campo(primeiro!, 'Incremento')).toBe('Nascim_p/resid.mãe');
    expect(campo(primeiro!, 'zeradas')).toBe('exibirlz');
    expect(primeiro!.campos.filter(([n]) => n === 'Arquivos').map(([, v]) => v)).toEqual(['nvsc25.dbf', 'nvsc24.dbf']);
  });

  it('grava o total de nascidos e cada parte, em pessoas, nos quatro lugares', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(linhaDe(linhas, '4211702', '')).toEqual({
      idExterno: '4211702::nascidos_vivos:2024',
      periodo: '2024',
      indicador: 'nascidos_vivos',
      lugar: '4211702',
      recorte: '',
      valor: '100',
      texto: null,
      unidade: 'pessoas',
      preliminar: false,
    });
    expect(linhaDe(linhas, '4211702', 'consultas:7_ou_mais_consultas')?.valor).toBe('80');
    expect(linhaDe(linhas, '4211702', 'parto:cesario')?.valor).toBe('60');
    expect(linhaDe(linhas, '4211702', 'idade:15_a_19_anos')?.valor).toBe('10');
    expect(linhaDe(linhas, '4211702', 'peso:1500_a_2499_g')?.valor).toBe('5');
    expect(new Set(linhas.map((l) => l.lugar))).toEqual(new Set(['4211702', 'rs42015', '42', '1']));
  });

  it('a categoria Ignorado fica guardada e entra na soma do total', async () => {
    const { linhas } = await rodar();

    expect(linhaDe(linhas, '4211702', 'consultas:ignorado')?.valor).toBe('10');
  });

  it('o ano depois do último dado final é marcado preliminar', async () => {
    const { linhas } = await rodar();

    expect(linhaDe(linhas, '4211702', '', '2025')?.preliminar).toBe(true);
    expect(linhaDe(linhas, '4211702', '', '2024')?.preliminar).toBe(false);
  });

  it('as linhas zeradas de anos fora dos arquivos pedidos ficam de fora', async () => {
    const comAnosVelhos = (pedido: PedidoAoDatasus) => {
      const tabela = respostaPadrao(pedido);
      return {
        ...tabela,
        linhas: [{ rotulo: '1981', valores: tabela.linhas[0]!.valores.map(() => '0') }, ...tabela.linhas],
      };
    };

    const { linhas } = await rodar(comAnosVelhos);

    expect(linhas.some((l) => l.periodo === '1981')).toBe(false);
  });

  it('a região sem linha no TabNet fica de fora, e os outros lugares seguem', async () => {
    const semRegiao = (pedido: PedidoAoDatasus) =>
      filtroDoPedido(pedido)?.[0] === 'SRegião_de_Saúde_(CIR)'
        ? { ...respostaPadrao(pedido), linhas: [] }
        : respostaPadrao(pedido);

    const { linhas, validacao } = await rodar(semRegiao);

    expect(linhas.some((l) => l.lugar === 'rs42015')).toBe(false);
    expect(validacao.erros).toEqual([]);
  });

  it('partes que não fecham com o total de um quadro são erro da validação', async () => {
    const naoFecha = (pedido: PedidoAoDatasus) => {
      const tabela = respostaPadrao(pedido);
      if (campo(pedido, 'Coluna') !== 'Tipo_de_parto' || filtroDoPedido(pedido)?.[1] !== '176') return tabela;
      return { ...tabela, linhas: tabela.linhas.map((l) => ({ ...l, valores: ['41', '60', '100'] })) };
    };

    const { validacao } = await rodar(naoFecha);

    expect(validacao.erros).toContain('4211702, 2024: as partes de parto somam 101; o total é 100');
  });

  it('resposta sem a nota de dado final é erro da coleta, sem adivinhar o preliminar', async () => {
    const semNota = (pedido: PedidoAoDatasus) => ({ ...respostaPadrao(pedido), finaisAte: null });

    const { coleta } = await rodar(semNota);

    expect(coleta.erros).toContain('DATASUS: sinasc/cnv/nvsc sem a nota de dado final (Consult_pré-natal)');
  });

  it('filtro de município que não é Orleans é erro da coleta', async () => {
    const outro = (pedido: PedidoAoDatasus) =>
      filtroDoPedido(pedido)?.[1] === '176'
        ? { ...respostaPadrao(pedido), filtros: { Município: '420460 CRICIUMA' } }
        : respostaPadrao(pedido);

    const { coleta } = await rodar(outro);

    expect(coleta.erros).toContain('DATASUS: o filtro de 4211702 trouxe "420460 CRICIUMA"');
  });
});
