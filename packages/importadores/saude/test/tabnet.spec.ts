import { describe, expect, it } from 'vitest';
import { ClienteHttp } from '../src/http';
import { ClienteTabnet, corpoLatin1, ehPreliminar, lerTabnet, numeroDoTabnet } from '../src/tabnet';
import { EsperaFake, respostaLatin1, TransporteHttpFake } from './support/http';
import { paginaTabnet } from './support/tabnet';

const tresAnos = () =>
  paginaTabnet({
    cabecalho: ['Ano', '2.1 D.Total Sa&uacute;de/Hab', '3.2 %R.Pr&oacute;prios em Sa&uacute;de-EC 29'],
    linhas: [
      ['2022', '1.234,56', '20,10'],
      ['2023', '1.300,00', '21,00'],
      ['2024', '1.401,25', '-'],
    ],
    total: ['1.311,94', '20,55'],
    filtros: { 'Munic-BR': '421170 Orleans' },
  });

describe('lerTabnet', () => {
  it('três anos viram três linhas, com o cabeçalho sem entidades e os números em decimal', () => {
    const tabela = lerTabnet(tresAnos());

    expect(tabela.cabecalho).toEqual(['Ano', '2.1 D.Total Saúde/Hab', '3.2 %R.Próprios em Saúde-EC 29']);
    expect(tabela.linhas).toEqual([
      { rotulo: '2022', valores: ['1234.56', '20.10'] },
      { rotulo: '2023', valores: ['1300.00', '21.00'] },
      { rotulo: '2024', valores: ['1401.25', null] },
    ]);
  });

  it('a linha Total, que no SIOPS é a média dos anos, é descartada', () => {
    expect(lerTabnet(tresAnos()).linhas.map((l) => l.rotulo)).not.toContain('Total');
  });

  it('os filtros da página saem pelo rótulo, sem entidades', () => {
    const tabela = lerTabnet(paginaTabnet({ cabecalho: ['Ano', 'N'], linhas: [['2024', 1]] }));

    expect(tabela.filtros).toEqual({ Município: '421170 ORLEANS', Período: '2023-2025' });
  });

  it('com a legenda do DATASUS, o traço é zero', () => {
    const tabela = lerTabnet(
      paginaTabnet({ cabecalho: ['Ano', 'Nenhuma', 'Total'], linhas: [['2023', '-', 314]], legendaDoTraco: true }),
    );

    expect(tabela.linhas[0]!.valores).toEqual(['0', '314']);
  });

  it('as notas dão o último ano de dado final', () => {
    const tabela = lerTabnet(
      paginaTabnet({
        cabecalho: ['Ano', 'N'],
        linhas: [['2024', 1]],
        notas: [
          'Dados finais dispon&iacute;veis at&eacute; 2024 - data de extra&ccedil;&atilde;o 02/12/2025.',
          'Dados de 2025 - Preliminares - data de extra&ccedil;&atilde;o 28/07/2026.',
        ],
      }),
    );

    expect(tabela.finaisAte).toBe(2024);
  });

  it('sem a nota de dado final, finaisAte é nulo', () => {
    expect(lerTabnet(tresAnos()).finaisAte).toBeNull();
  });

  it('resposta sem o bloco <PRE> é erro de formato, não lista vazia', () => {
    expect(() => lerTabnet('<HTML><BODY>Erro no servidor</BODY></HTML>')).toThrow(
      'TabNet: resposta sem o bloco <PRE> do formato prn',
    );
  });

  it('linha com mais células que o cabeçalho é erro de formato', () => {
    const html = paginaTabnet({ cabecalho: ['Ano', 'N'], linhas: [['2024', 1, 2]] });

    expect(() => lerTabnet(html)).toThrow('TabNet: a linha "2024" tem 3 células; o cabeçalho tem 2');
  });
});

describe('ehPreliminar', () => {
  it.each([
    [2024, false],
    [2025, true],
    [2026, true],
  ])('com dado final até 2024, o ano %i preliminar é %s', (ano, esperado) => {
    expect(ehPreliminar({ finaisAte: 2024 }, ano)).toBe(esperado);
  });

  it('sem a nota, nenhum ano é marcado', () => {
    expect(ehPreliminar({ finaisAte: null }, 2026)).toBe(false);
  });
});

describe('numeroDoTabnet', () => {
  it.each([
    ['1.575,58', '1575.58'],
    ['2.832', '2832'],
    ['0,0', '0.0'],
    ['325', '325'],
  ])('%s vira %s', (celula, esperado) => {
    expect(numeroDoTabnet(celula, { tracoEhZero: false })).toBe(esperado);
  });

  it.each([['-'], ['...'], ['']])('%j sem a legenda vira nulo', (celula) => {
    expect(numeroDoTabnet(celula, { tracoEhZero: false })).toBeNull();
  });

  it('texto que não é número é erro, em vez de virar nulo', () => {
    expect(() => numeroDoTabnet('n/d', { tracoEhZero: false })).toThrow('TabNet: célula "n/d" não é número');
  });
});

describe('corpoLatin1', () => {
  it('codifica nome e valor em latin1, com o acento em um byte', () => {
    expect(
      corpoLatin1([
        ['SMunicípio', '176'],
        ['Incremento', 'Nascim_p/resid.mãe'],
      ]),
    ).toBe('SMunic%EDpio=176&Incremento=Nascim_p%2Fresid.m%E3e');
  });
});

describe('ClienteTabnet', () => {
  it('consulta manda o formato prn em latin1 e devolve a tabela lida', async () => {
    const transporte = new TransporteHttpFake([respostaLatin1(tresAnos())]);
    const cliente = new ClienteTabnet(new ClienteHttp('TabNet', transporte.buscar, new EsperaFake().esperar));

    const tabela = await cliente.consultar('http://tabnet.datasus.gov.br/cgi/tabcgi.exe?sinasc/cnv/nvsc.def', [
      ['Linha', 'Ano_do_nascimento'],
      ['SMunicípio', '176'],
    ]);

    expect(transporte.pedidos[0]!.corpo).toBe('Linha=Ano_do_nascimento&SMunic%EDpio=176&formato=prn&mostre=Mostra');
    expect(tabela.linhas).toHaveLength(3);
  });
});
