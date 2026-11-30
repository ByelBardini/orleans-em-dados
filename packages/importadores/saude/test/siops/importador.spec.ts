import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorSiops } from '../../src/siops/importador';
import { ClienteSiopsFake } from '../support/siops-fake';
import { demonstrativoAte2019, demonstrativoDesde2020 } from '../support/siops';

const consultaCom = (html: (ano: number) => string) => {
  const cliente = new ClienteSiopsFake(html);
  const consulta = criarImportadorSiops({ cliente }).consultas.find((c) => c.chave === 'siops_demonstrativo')!;
  return { cliente, consulta };
};

async function rodar(consulta: ConsultaImportada, ano: number) {
  const coleta = await consulta.coletar({ ano });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

describe('declaração do importador do SIOPS', () => {
  it('o demonstrativo usa o id e a chave do catálogo', () => {
    const importador = criarImportadorSiops({ cliente: new ClienteSiopsFake(() => '') });

    expect(importador.id).toBe('siops');
    expect(importador.fonte).toBe('siops');
    expect(importador.consultas.map((c) => [c.id, c.chave])).toContainEqual([900601, 'siops_demonstrativo']);
  });

  it('a rodada é diária, às 7h', () => {
    expect(criarImportadorSiops({ cliente: new ClienteSiopsFake(() => '') }).agenda).toBe('0 7 * * *');
  });

  it.each([
    ['2027-04-30T12:00:00.000Z', [2025, 2024]],
    ['2027-05-01T12:00:00.000Z', [2026, 2025]],
  ])('rodada em %s atualiza os exercícios %j', (agora, anos) => {
    expect(criarImportadorSiops({ cliente: new ClienteSiopsFake(() => '') }).anosDaRodada(new Date(agora))).toEqual(
      anos,
    );
  });

  it('o histórico do demonstrativo não começa antes de 2013', () => {
    const carga = criarImportadorSiops({ cliente: new ClienteSiopsFake(() => '') }).anosDaCarga!(
      new Date('2026-11-28T12:00:00.000Z'),
      20,
    );

    expect(carga.find((c) => c.chave === 'siops_demonstrativo')!.anos).toEqual([
      2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025,
    ]);
  });
});

describe('consulta siops_demonstrativo', () => {
  it('pede o demonstrativo do exercício e grava cada item como linha de Orleans', async () => {
    const { consulta, cliente } = consultaCom((ano) => demonstrativoDesde2020({ ano }));

    const { linhas, validacao } = await rodar(consulta, 2024);

    expect(cliente.anos).toEqual([2024]);
    expect(validacao.erros).toEqual([]);
    expect(linhas.find((l) => l.indicador === 'indice_saude')).toEqual({
      idExterno: '4211702::indice_saude:2024',
      periodo: '2024',
      indicador: 'indice_saude',
      lugar: '4211702',
      recorte: '',
      valor: '10500000.00',
      percentual: '21.00',
    });
    expect(linhas.find((l) => l.indicador === 'asps' && l.recorte === 'atencao_basica')!.idExterno).toBe(
      '4211702:atencao_basica:asps:2024',
    );
  });

  it('o layout até 2019 também passa', async () => {
    const { consulta } = consultaCom((ano) => demonstrativoAte2019({ ano }));

    expect((await rodar(consulta, 2018)).validacao.erros).toEqual([]);
  });

  it('município do cabeçalho diferente de Orleans é erro da coleta', async () => {
    const { consulta } = consultaCom((ano) => demonstrativoDesde2020({ ano, municipio: 'Criciúma' }));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain(
      'SIOPS: o demonstrativo é de "Criciúma", não de Orleans',
    );
  });

  it('exercício do cabeçalho diferente do pedido é erro da coleta', async () => {
    const { consulta } = consultaCom(() => demonstrativoDesde2020({ ano: 2023 }));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain(
      'SIOPS: o demonstrativo é do exercício 2023; pedido 2024',
    );
  });

  it('linha-chave ausente é erro da coleta', async () => {
    const { consulta } = consultaCom((ano) => demonstrativoDesde2020({ ano, omitir: ['(=) VALOR APLICADO'] }));

    expect((await consulta.coletar({ ano: 2024 })).erros).toContain(
      'SIOPS: o demonstrativo não traz a linha indice_saude',
    );
  });

  it('percentual incoerente com o aplicado e a base rejeita na validação', async () => {
    const html = (ano: number) => demonstrativoDesde2020({ ano }).replaceAll('>21,00<', '>21,50<');
    const { consulta } = consultaCom(html);

    expect((await rodar(consulta, 2024)).validacao.erros).toEqual([
      'indice_saude: aplicado ÷ base = 21.0000%, e a fonte diz 21.50%',
    ]);
  });
});
