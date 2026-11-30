// Demonstrativo da LRF do SIOPS em HTML, nos dois layouts que a fonte usa (até 2019 e desde 2020), com
// os textos das linhas como a página real e números fictícios. As contas fecham: aplicado ÷ base = percentual,
// subfunções = total (XI), transferências = total (XXIX).

type Celulas = string[];

const linha = (rotulo: string, ...celulas: Celulas) =>
  `<tr><td class="rotulo">${rotulo}</td>${celulas.map((c) => `<td align="right">${c}</td>`).join('')}</tr>`;

const cabecalhoDoEnte = (municipio: string, ano: number) => `
<table><tr><td>UF: Santa Catarina</td><td>MUNIC&Iacute;PIO: ${municipio}</td></tr></table>
<table>
<tr><td>RELAT&Oacute;RIO RESUMIDO DA EXECU&Ccedil;&Atilde;O OR&Ccedil;AMENT&Aacute;RIA</td></tr>
<tr><td>Exerc&iacute;cio de ${ano}</td></tr>
<tr><td>Dados Homologados em 11/03/25 23:34:41</td></tr>
</table>`;

/** Os valores principais do layout desde 2020; o resto da página é como a real. */
export type ValoresDesde2020 = {
  base: string;
  subfuncoes: [string, string, string, string, string, string, string];
  totalDasSubfuncoes: string;
  aplicado: string;
  minimo: string;
  percentual: string;
  transferencias: { total: string; uniao: string; estado: string; municipios: string };
  naoComputadas: string;
  despesaTotal: string;
};

export const VALORES_DESDE_2020: ValoresDesde2020 = {
  base: '50.000.000,00',
  subfuncoes: ['9.000.000,00', '1.000.000,00', '0,00', '250.000,00', '250.000,00', '0,00', '0,00'],
  totalDasSubfuncoes: '10.500.000,00',
  aplicado: '10.500.000,00',
  minimo: '7.500.000,00',
  percentual: '21,00',
  transferencias: { total: '8.000.000,00', uniao: '6.000.000,00', estado: '1.900.000,00', municipios: '100.000,00' },
  naoComputadas: '7.000.000,00',
  despesaTotal: '17.500.000,00',
};

const SUBFUNCOES_DA_ASPS = [
  'ATEN&Ccedil;&Atilde;O B&Aacute;SICA (IV)',
  'ASSIST&Ecirc;NCIA HOSPITALAR E AMBULATORIAL (V)',
  'SUPORTE PROFIL&Aacute;TICO E TERAP&Ecirc;UTICO (VI)',
  'VIGIL&Acirc;NCIA SANIT&Aacute;RIA (VII)',
  'VIGIL&Acirc;NCIA EPIDEMIOL&Oacute;GICA (VIII)',
  'ALIMENTA&Ccedil;&Atilde;O E NUTRI&Ccedil;&Atilde;O (IX)',
  'OUTRAS SUBFUN&Ccedil;&Otilde;ES (X)',
];

// Colunas das despesas: dotação inicial, atualizada, empenhada, %, liquidada, %, paga, %, RP não processados.
const despesa = (empenhada: string) => [
  '1,00',
  '2,00',
  empenhada,
  '99,00',
  empenhada,
  '99,00',
  empenhada,
  '99,00',
  '0,00',
];

export function demonstrativoDesde2020({
  ano = 2024,
  municipio = 'Orleans',
  valores = VALORES_DESDE_2020,
  omitir = [] as string[],
  grafiaDaBase = 'TRANFER&Ecirc;NCIAS',
} = {}): string {
  const v = valores;
  const linhas = [
    linha('RECEITA DE IMPOSTOS (I)', '1,00', '1,00', '1,00', '100,00'),
    linha(
      `TOTAL DAS RECEITAS RESULTANTES DE IMPOSTOS E ${grafiaDaBase} CONSTITUCIONAIS E LEGAIS - (III) = (I) + (II)`,
      '1,00',
      '1,00',
      v.base,
      '100,00',
    ),
    ...SUBFUNCOES_DA_ASPS.flatMap((rotulo, i) => [
      linha(rotulo, ...despesa(v.subfuncoes[i]!)),
      linha('Despesas Correntes', ...despesa(v.subfuncoes[i]!)),
      linha('Despesas de Capital', ...despesa('0,00')),
    ]),
    linha('TOTAL (XI) = (IV + V + VI + VII + VIII + IX + X)', ...despesa(v.totalDasSubfuncoes)),
    linha('Total das Despesas com ASPS (XII) = (XI)', v.aplicado, v.aplicado, v.aplicado),
    linha('(=) VALOR APLICADO EM ASPS (XVI) = (XII - XIII - XIV - XV)', v.aplicado, v.aplicado, v.aplicado),
    linha('Despesa M&iacute;nima a ser Aplicada em ASPS (XVII) = (III) x 15% (LC 141/2012)', v.minimo),
    linha('Despesa M&iacute;nima a ser Aplicada em ASPS (XVII) = (III) x % (Lei Org&acirc;nica Municipal)', 'N/A'),
    linha(
      'PERCENTUAL DA RECEITA DE IMPOSTOS E TRANSFER&Ecirc;NCIAS CONSTITUCIONAIS E LEGAIS APLICADO EM ASPS (XVI / III)*100 (m&iacute;nimo de 15% conforme LC n&deg; 141/2012 ou % da Lei Org&acirc;nica Municipal)',
      v.percentual,
      v.percentual,
      v.percentual,
    ),
    linha('Empenhos de 2024', '1,00', '2,00', '1,00'),
    linha(
      'RECEITAS DE TRANSFER&Ecirc;NCIAS PARA A SA&Uacute;DE (XXIX)',
      '1,00',
      '1,00',
      v.transferencias.total,
      '100,00',
    ),
    linha('Provenientes da Uni&atilde;o', '1,00', '1,00', v.transferencias.uniao, '100,00'),
    linha('Provenientes dos Estados', '1,00', '1,00', v.transferencias.estado, '100,00'),
    linha('Provenientes de Outros Munic&iacute;pios', '1,00', '1,00', v.transferencias.municipios, '100,00'),
    // O bloco das não computadas repete as subfunções com outra numeração: não são as da ASPS.
    linha('ATEN&Ccedil;&Atilde;O B&Aacute;SICA (XXXIII)', ...despesa('5.000.000,00')),
    linha(
      'TOTAL DAS DESPESAS N&Atilde;O COMPUTADAS NO C&Aacute;LCULO DO M&Iacute;NIMO (XL) = (XXXIII + XXXIV + XXXV + XXXVI + XXXVII + XXXVIII+ XXXIX)',
      ...despesa(v.naoComputadas),
    ),
    linha('ATEN&Ccedil;&Atilde;O B&Aacute;SICA(XLI) = (IV + XXXIII)', ...despesa('14.000.000,00')),
    linha('TOTAL DAS DESPESAS COM SA&Uacute;DE (XLVIII) = (XI + XL)', ...despesa(v.despesaTotal)),
  ].filter((l) => !omitir.some((o) => l.includes(o)));
  return `<html><body>${cabecalhoDoEnte(municipio, ano)}<table>${linhas.join('\n')}</table></body></html>`;
}

export type ValoresAte2019 = {
  base: string;
  aplicado: string;
  percentual: string;
  transferencias: { total: string; uniao: string; estado: string; municipios: string; outras: string };
  naoComputadas: string;
  despesaTotal: string;
};

export const VALORES_ATE_2019: ValoresAte2019 = {
  base: '40.000.000,00',
  aplicado: '8.000.000,00',
  percentual: '20,00',
  transferencias: {
    total: '5.000.000,00',
    uniao: '4.500.000,00',
    estado: '400.000,00',
    municipios: '0,00',
    outras: '100.000,00',
  },
  naoComputadas: '4.000.000,00',
  despesaTotal: '12.000.000,00',
};

/** O layout até 2019: sem subfunções nem mínimo em reais; o valor fica antes do percentual da linha. */
export function demonstrativoAte2019({ ano = 2018, municipio = 'Orleans', valores = VALORES_ATE_2019 } = {}): string {
  const v = valores;
  const linhas = [
    linha(
      'TOTAL DAS RECEITAS PARA APURA&Ccedil;&Atilde;O DA APLICA&Ccedil;&Atilde;O EM A&Ccedil;&Otilde;ES E SERVI&Ccedil;OS P&Uacute;BLICOS DE SA&Uacute;DE (III) = I + II',
      '1,00',
      '1,00',
      v.base,
      '100,00',
    ),
    linha(
      'TRANSFER&Ecirc;NCIA DE RECURSOS DO SISTEMA &Uacute;NICO DE SA&Uacute;DE-SUS',
      '1,00',
      '1,00',
      v.transferencias.total,
      '100,00',
    ),
    linha('Provenientes da Uni&atilde;o', '1,00', '1,00', v.transferencias.uniao, '100,00'),
    linha('Provenientes dos Estados', '1,00', '1,00', v.transferencias.estado, '100,00'),
    linha('Provenientes de Outros Munic&iacute;pios', '1,00', '1,00', v.transferencias.municipios, '100,00'),
    linha('Outras Receitas do SUS', '1,00', '1,00', v.transferencias.outras, '100,00'),
    linha('TOTAL DAS DESPESAS COM SA&Uacute;DE (IV)', '1,00', '2,00', '', v.despesaTotal, '90,00'),
    linha('TOTAL DAS DESPESAS COM SA&Uacute;DE N&Atilde;O COMPUTADAS (V)', '', 'N/A', '', v.naoComputadas, '40,00'),
    linha(
      'TOTAL DAS DESPESAS COM A&Ccedil;&Otilde;ES E SERVI&Ccedil;OS P&Uacute;BLICOS DE SA&Uacute;DE (VI) = [(IV(f+g)-V(h+i)]',
      '',
      'N/A',
      '',
      v.aplicado,
      '',
    ),
    linha(
      'PERCENTUAL DE APLICA&Ccedil;&Atilde;O EM A&Ccedil;&Otilde;ES E SERVI&Ccedil;OS P&Uacute;BLICOS DE SA&Uacute;DE SOBRE A RECEITA DE IMPOSTOS L&Iacute;QUIDA E TRANSFER&Ecirc;NCIAS CONSTITUCIONAIS E LEGAIS (VII%) = [VI(h+i) / IIIb x 100] - LIMITE CONSTITUCIONAL 15%4',
      v.percentual,
    ),
  ];
  return `<html><body>${cabecalhoDoEnte(municipio, ano)}<table>${linhas.join('\n')}</table></body></html>`;
}
