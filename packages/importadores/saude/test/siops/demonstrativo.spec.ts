import { describe, expect, it } from 'vitest';
import { lerDemonstrativo, validarDemonstrativo } from '../../src/siops/demonstrativo';
import { demonstrativoAte2019, demonstrativoDesde2020, VALORES_DESDE_2020 } from '../support/siops';

const item = (leitura: ReturnType<typeof lerDemonstrativo>, indicador: string, recorte = '') =>
  leitura.itens.find((i) => i.indicador === indicador && i.recorte === recorte);

const linhasDe = (leitura: ReturnType<typeof lerDemonstrativo>) =>
  leitura.itens.map((i) => ({ ...i, idExterno: `${i.recorte}:${i.indicador}`, periodo: '2024', lugar: '4211702' }));

describe('lerDemonstrativo, layout desde 2020', () => {
  const leitura = lerDemonstrativo(demonstrativoDesde2020());

  it('lê o município, o exercício e o layout do cabeçalho', () => {
    expect(leitura).toMatchObject({ layout: 'desde_2020', municipio: 'Orleans', exercicio: 2024, erros: [] });
  });

  it('a base de impostos (III), o aplicado (XVI) com o percentual e o mínimo (XVII) saem em reais exatos', () => {
    expect(item(leitura, 'receita_impostos')).toEqual({
      indicador: 'receita_impostos',
      recorte: '',
      valor: '50000000.00',
      percentual: null,
    });
    expect(item(leitura, 'indice_saude')).toMatchObject({ valor: '10500000.00', percentual: '21.00' });
    expect(item(leitura, 'minimo_exigido')).toMatchObject({ valor: '7500000.00', percentual: null });
  });

  it('as subfunções da ASPS vêm do bloco (IV) a (X), não do bloco das não computadas', () => {
    const asps = leitura.itens.filter((i) => i.indicador === 'asps').map((i) => [i.recorte, i.valor]);

    expect(asps).toEqual([
      ['atencao_basica', '9000000.00'],
      ['hospitalar', '1000000.00'],
      ['profilatico', '0.00'],
      ['vigilancia_sanitaria', '250000.00'],
      ['vigilancia_epidemiologica', '250000.00'],
      ['alimentacao', '0.00'],
      ['outras', '0.00'],
      ['total', '10500000.00'],
    ]);
  });

  it('as transferências para a saúde saem por origem e no total', () => {
    const transferencias = leitura.itens
      .filter((i) => i.indicador === 'transferencias_sus')
      .map((i) => [i.recorte, i.valor]);

    expect(transferencias).toEqual([
      ['total', '8000000.00'],
      ['uniao', '6000000.00'],
      ['estado', '1900000.00'],
      ['outros_municipios', '100000.00'],
    ]);
  });

  it('as não computadas (XL) e o total das despesas com saúde (XLVIII) saem do empenhado', () => {
    expect(item(leitura, 'despesas_nao_computadas')?.valor).toBe('7000000.00');
    expect(item(leitura, 'despesa_total')?.valor).toBe('17500000.00');
  });

  it('a base escrita como a fonte ("TRANFERÊNCIAS") e com a grafia certa são aceitas', () => {
    const certa = lerDemonstrativo(demonstrativoDesde2020({ grafiaDaBase: 'TRANSFER&Ecirc;NCIAS' }));

    expect(item(certa, 'receita_impostos')?.valor).toBe('50000000.00');
  });

  it('subfunção sem valor vira nulo, sem lançar', () => {
    const valores = {
      ...VALORES_DESDE_2020,
      subfuncoes: [...VALORES_DESDE_2020.subfuncoes] as typeof VALORES_DESDE_2020.subfuncoes,
    };
    valores.subfuncoes[5] = '';

    expect(item(lerDemonstrativo(demonstrativoDesde2020({ valores })), 'asps', 'alimentacao')?.valor).toBeNull();
  });

  it('linha-chave ausente é erro que cita a linha', () => {
    const semMinimo = lerDemonstrativo(demonstrativoDesde2020({ omitir: ['(XVII) = (III) x 15%'] }));

    expect(semMinimo.erros).toEqual(['SIOPS: o demonstrativo não traz a linha minimo_exigido']);
  });

  it('linha-chave com texto novo é erro, sem adivinhar a linha', () => {
    const html = demonstrativoDesde2020().replace(
      '(=) VALOR APLICADO EM ASPS (XVI)',
      '(=) VALOR APLICADO NA SAÚDE (XVI)',
    );

    expect(lerDemonstrativo(html).erros).toContain('SIOPS: o demonstrativo não traz a linha indice_saude');
  });
});

describe('lerDemonstrativo, layout até 2019', () => {
  const leitura = lerDemonstrativo(demonstrativoAte2019());

  it('lê a base, o aplicado (VI) com o percentual (VII), as não computadas (V) e o total (IV)', () => {
    expect(leitura).toMatchObject({ layout: 'ate_2019', exercicio: 2018, erros: [] });
    expect(item(leitura, 'receita_impostos')?.valor).toBe('40000000.00');
    expect(item(leitura, 'indice_saude')).toMatchObject({ valor: '8000000.00', percentual: '20.00' });
    expect(item(leitura, 'despesas_nao_computadas')?.valor).toBe('4000000.00');
    expect(item(leitura, 'despesa_total')?.valor).toBe('12000000.00');
  });

  it('a regra antiga não tem subfunções nem mínimo em reais, e isso não é erro', () => {
    expect(leitura.itens.filter((i) => i.indicador === 'asps' || i.indicador === 'minimo_exigido')).toEqual([]);
  });

  it('as transferências do SUS incluem as outras receitas do SUS', () => {
    expect(item(leitura, 'transferencias_sus', 'outras_receitas_sus')?.valor).toBe('100000.00');
  });
});

describe('lerDemonstrativo, cabeçalho', () => {
  it('página sem nenhuma das linhas conhecidas é layout desconhecido', () => {
    expect(lerDemonstrativo('<html><table><tr><td>Erro</td></tr></table></html>').erros).toEqual([
      'SIOPS: layout desconhecido do demonstrativo',
    ]);
  });

  it('o município do cabeçalho sai como a página escreve', () => {
    expect(lerDemonstrativo(demonstrativoDesde2020({ municipio: 'Criciúma' })).municipio).toBe('Criciúma');
  });
});

describe('validarDemonstrativo', () => {
  it('demonstrativo coerente passa', () => {
    expect(validarDemonstrativo(linhasDe(lerDemonstrativo(demonstrativoDesde2020())))).toEqual([]);
  });

  it('percentual truncado pela fonte, a menos de 0,01 da conta, passa', () => {
    const valores = { ...VALORES_DESDE_2020, aplicado: '10.504.999,99' };
    valores.subfuncoes = ['9.004.999,99', ...VALORES_DESDE_2020.subfuncoes.slice(1)] as typeof valores.subfuncoes;
    valores.totalDasSubfuncoes = '10.504.999,99';

    expect(validarDemonstrativo(linhasDe(lerDemonstrativo(demonstrativoDesde2020({ valores }))))).toEqual([]);
  });

  it('aplicado ÷ base longe do percentual em mais de 0,01 é erro', () => {
    const valores = { ...VALORES_DESDE_2020, percentual: '21,02' };

    expect(validarDemonstrativo(linhasDe(lerDemonstrativo(demonstrativoDesde2020({ valores }))))).toEqual([
      'indice_saude: aplicado ÷ base = 21.0000%, e a fonte diz 21.02%',
    ]);
  });

  it('subfunções que não fecham com o total (XI) são erro', () => {
    const valores = { ...VALORES_DESDE_2020, totalDasSubfuncoes: '10.500.000,01' };

    expect(validarDemonstrativo(linhasDe(lerDemonstrativo(demonstrativoDesde2020({ valores }))))).toContain(
      'asps: a soma das subfunções (10500000.00) difere do total (10500000.01)',
    );
  });

  it('transferências que não fecham com o total (XXIX) são erro', () => {
    const valores = {
      ...VALORES_DESDE_2020,
      transferencias: { ...VALORES_DESDE_2020.transferencias, uniao: '6.000.000,10' },
    };

    expect(validarDemonstrativo(linhasDe(lerDemonstrativo(demonstrativoDesde2020({ valores }))))).toEqual([
      'transferencias_sus: a soma das origens (8000000.10) difere do total (8000000.00)',
    ]);
  });

  it('no layout até 2019 a soma das transferências inclui as outras receitas do SUS', () => {
    expect(validarDemonstrativo(linhasDe(lerDemonstrativo(demonstrativoAte2019())))).toEqual([]);
  });

  it('sem a base, o percentual não é conferido e o erro diz o que falta', () => {
    const linhas = linhasDe(lerDemonstrativo(demonstrativoAte2019())).filter((l) => l.indicador !== 'receita_impostos');

    expect(validarDemonstrativo(linhas)).toEqual(['receita_impostos: o demonstrativo não traz a linha']);
  });

  it('valor do percentual ausente na linha do índice é erro', () => {
    const linhas = linhasDe(lerDemonstrativo(demonstrativoAte2019())).map((l) =>
      l.indicador === 'indice_saude' ? { ...l, percentual: null } : l,
    );

    expect(validarDemonstrativo(linhas)).toEqual(['indice_saude: sem o percentual']);
  });
});
