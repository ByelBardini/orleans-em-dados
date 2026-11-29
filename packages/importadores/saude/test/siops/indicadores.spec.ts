import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorSiops } from '../../src/siops/importador';
import { camposDosIndicadores } from '../../src/siops/indicadores';
import type { TabelaTabnet } from '../../src/tabnet';
import { ClienteSiopsFake } from '../support/siops-fake';

const CABECALHO = [
  '2.1 D.Total Saúde/Hab',
  '2.2 %D.Pessoal/D.Total',
  '3.1 %Transf.SUS/D.Total',
  '1.3 %Transf. para a Saúde (SUS)',
  '3.2 %R.Próprios em Saúde-EC 29',
];

const tabela = (rotulo: string, linhas: [string, ...(string | null)[]][]): TabelaTabnet => ({
  cabecalho: [rotulo, ...CABECALHO],
  linhas: linhas.map(([r, ...valores]) => ({ rotulo: r, valores })),
  filtros: rotulo === 'Ano' ? { 'Munic-BR': '421170 Orleans' } : {},
  finaisAte: null,
});

const deOrleans = (ano = 2024) => tabela('Ano', [[String(ano), '1000.50', '40.00', '30.25', '20.00', '18.75']]);
const porUf = () =>
  tabela('UF', [
    ['Paraná', '1.00', '1.00', '1.00', '1.00', '1.00'],
    ['Santa Catarina', '1100.00', '45.00', '25.00', '15.00', '19.50'],
  ]);

const consultaCom = (resposta: (campos: readonly (readonly [string, string])[]) => TabelaTabnet) => {
  const cliente = new ClienteSiopsFake(() => '', resposta);
  const consulta = criarImportadorSiops({ cliente }).consultas.find((c) => c.chave === 'siops_indicadores')!;
  return { cliente, consulta };
};

const linhaDoPedido = (campos: readonly (readonly [string, string])[]) => campos.find(([n]) => n === 'Linha')![1];
const respostaPadrao =
  (orleans = deOrleans(), uf = porUf()) =>
  (campos: readonly (readonly [string, string])[]) =>
    linhaDoPedido(campos) === 'Ano' ? orleans : uf;

async function rodar(consulta: ConsultaImportada, ano = 2024) {
  const coleta = await consulta.coletar({ ano });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

describe('camposDosIndicadores', () => {
  it('pede os cinco indicadores no arquivo do exercício, com Orleans pelo código interno 4509', () => {
    const campos = camposDosIndicadores(2024, 'municipio');

    expect(campos).toContainEqual(['Linha', 'Ano']);
    expect(campos).toContainEqual(['Arquivos', 'indmun24.dbf']);
    expect(campos).toContainEqual(['SMunic-BR', '4509']);
    expect(campos.filter(([n]) => n === 'Incremento').map(([, v]) => v)).toEqual([
      '2.1_D.Total_Saúde/Hab',
      '2.2_%D.Pessoal/D.Total',
      '3.1_%Transf.SUS/D.Total',
      '1.3_%Transf._para_a_Saúde_(SUS)',
      '3.2_%R.Próprios_em_Saúde-EC_29',
    ]);
  });

  it('o pedido por UF não filtra município', () => {
    const campos = camposDosIndicadores(2009, 'uf');

    expect(campos).toContainEqual(['Linha', 'UF']);
    expect(campos).toContainEqual(['Arquivos', 'indmun09.dbf']);
    expect(campos).toContainEqual(['SMunic-BR', 'TODAS_AS_CATEGORIAS__']);
  });
});

describe('consulta siops_indicadores', () => {
  it('grava os indicadores de Orleans e de Santa Catarina, com a unidade de cada um', async () => {
    const { consulta } = consultaCom(respostaPadrao());

    const { linhas, validacao } = await rodar(consulta);

    expect(consulta.id).toBe(900602);
    expect(validacao.erros).toEqual([]);
    expect(linhas.filter((l) => l.lugar === '4211702').map((l) => [l.indicador, l.valor, l.unidade])).toEqual([
      ['despesa_por_habitante', '1000.50', 'reais'],
      ['pessoal_na_despesa', '40.00', '%'],
      ['transferencias_na_despesa', '30.25', '%'],
      ['transferencias_na_receita', '20.00', '%'],
      ['recursos_proprios', '18.75', '%'],
    ]);
    expect(linhas.find((l) => l.lugar === '42' && l.indicador === 'recursos_proprios')).toEqual({
      idExterno: '42::recursos_proprios:2024',
      periodo: '2024',
      indicador: 'recursos_proprios',
      lugar: '42',
      recorte: '',
      valor: '19.50',
      texto: null,
      unidade: '%',
      preliminar: false,
    });
  });

  it('indicador sem valor no TabNet fica nulo', async () => {
    const orleans = tabela('Ano', [['2024', '1000.50', null, '30.25', '20.00', '18.75']]);
    const { consulta } = consultaCom(respostaPadrao(orleans));

    const { linhas } = await rodar(consulta);

    expect(linhas.find((l) => l.lugar === '4211702' && l.indicador === 'pessoal_na_despesa')!.valor).toBeNull();
  });

  it('UF sem a linha de Santa Catarina não vira linha, e Orleans segue', async () => {
    const semSc = tabela('UF', [['Paraná', '1.00', '1.00', '1.00', '1.00', '1.00']]);
    const { consulta } = consultaCom(respostaPadrao(deOrleans(), semSc));

    const { linhas, validacao } = await rodar(consulta);

    expect(new Set(linhas.map((l) => l.lugar))).toEqual(new Set(['4211702']));
    expect(validacao.erros).toEqual([]);
  });

  it('coluna de indicador desconhecida é erro da coleta, citando o rótulo', async () => {
    const orleans = { ...deOrleans(), cabecalho: ['Ano', ...CABECALHO.slice(0, 4), '3.3 Novo indicador'] };
    const { consulta } = consultaCom(respostaPadrao(orleans));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain(
      'SIOPS: indicador desconhecido "3.3 Novo indicador"',
    );
  });

  it('linha de Orleans com ano diferente do exercício é erro da coleta', async () => {
    const { consulta } = consultaCom(respostaPadrao(deOrleans(2023)));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain(
      'SIOPS: o TabNet devolveu o ano 2023 na coleta de 2024',
    );
  });

  it('mais de uma linha de Orleans é erro da coleta', async () => {
    const duas = tabela('Ano', [
      ['2024', '1.00', '1.00', '1.00', '1.00', '1.00'],
      ['2023', '1.00', '1.00', '1.00', '1.00', '1.00'],
    ]);
    const { consulta } = consultaCom(respostaPadrao(duas));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain('SIOPS: o TabNet devolveu 2 linhas de Orleans');
  });

  it('filtro de município que não é Orleans é erro da coleta', async () => {
    const outro = { ...deOrleans(), filtros: { 'Munic-BR': '420460 Criciúma' } };
    const { consulta } = consultaCom(respostaPadrao(outro));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain(
      'SIOPS: o TabNet filtrou "420460 Criciúma", não Orleans',
    );
  });

  it('sem nenhum indicador de Orleans é erro na validação', async () => {
    const { consulta } = consultaCom(respostaPadrao(tabela('Ano', [])));

    expect((await rodar(consulta)).validacao.erros).toContain('siops_indicadores: o TabNet não trouxe Orleans');
  });
});
