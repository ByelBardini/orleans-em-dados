// O Demonstrativo da LRF do SIOPS (LC 141), 6º bimestre: o HTML vira os itens do índice de saúde.
// A fonte tem dois layouts: até 2019 (regra antiga, sem subfunções nem mínimo em reais) e desde 2020.
// As linhas são achadas pelo texto, com o numeral romano livre onde ele muda de um ano para o outro
// (as transferências são XXVIII em 2020 e XXIX depois). Linha que falta ou muda de texto é erro.
import { centavos, deCentavos, dinheiro, type Dinheiro } from '@orleans-em-dados/contracts';
import { linhasDaTabela } from '../html';
import type { LinhaDeFinanca } from '../linhas';
import { numeroDoTabnet } from '../tabnet';

export type Layout = 'ate_2019' | 'desde_2020';

export type ItemDoDemonstrativo = {
  indicador: string;
  recorte: string;
  valor: string | null;
  percentual: string | null;
};

export type LeituraDoDemonstrativo = {
  layout: Layout | null;
  municipio: string | null;
  exercicio: number | null;
  itens: ItemDoDemonstrativo[];
  erros: string[];
};

/** Célula de dinheiro ou percentual → texto decimal; vazio, "N/A" e "-" são sem dado. */
function numero(celula: string | undefined): string | null {
  if (celula === undefined || celula === 'N/A') return null;
  return numeroDoTabnet(celula, { tracoEhZero: false });
}

type Regra = {
  indicador: string;
  recorte?: string;
  rotulo: RegExp;
  /** Qual célula, depois do rótulo, tem o valor. */
  valor: (celulas: string[]) => string | undefined;
  percentual?: (celulas: string[]) => string | undefined;
  /** Linhas seguintes à achada, na ordem, para as partes (as origens das transferências). */
  partes?: { recorte: string; rotulo: RegExp }[];
};

const coluna = (i: number) => (celulas: string[]) => celulas[i];
// No layout antigo as colunas se fundem de um ano para o outro: o valor é a última célula preenchida antes
// da do percentual, que fecha a linha.
const antesDoPercentual = (celulas: string[]) =>
  celulas
    .slice(0, -1)
    .filter((c) => c !== '')
    .at(-1);
const ultima = (celulas: string[]) => celulas.at(-1);

// Empenhado do 6º bimestre: é a etapa que o índice usa no fim do exercício (nota 1 do demonstrativo).
const EMPENHADO = 2;
const REALIZADA = 2;

const SUBFUNCOES: [string, string][] = [
  ['atencao_basica', 'ATENÇÃO BÁSICA \\(IV\\)'],
  ['hospitalar', 'ASSISTÊNCIA HOSPITALAR E AMBULATORIAL \\(V\\)'],
  ['profilatico', 'SUPORTE PROFILÁTICO E TERAPÊUTICO \\(VI\\)'],
  ['vigilancia_sanitaria', 'VIGILÂNCIA SANITÁRIA \\(VII\\)'],
  ['vigilancia_epidemiologica', 'VIGILÂNCIA EPIDEMIOLÓGICA \\(VIII\\)'],
  ['alimentacao', 'ALIMENTAÇÃO E NUTRIÇÃO \\(IX\\)'],
  ['outras', 'OUTRAS SUBFUNÇÕES \\(X\\)'],
];

const ORIGENS = [
  { recorte: 'uniao', rotulo: /^Provenientes da União$/ },
  { recorte: 'estado', rotulo: /^Provenientes dos Estados$/ },
  { recorte: 'outros_municipios', rotulo: /^Provenientes de Outros Municípios$/ },
];

const REGRAS: Record<Layout, Regra[]> = {
  desde_2020: [
    {
      indicador: 'receita_impostos',
      // "TRANFERÊNCIAS" é a grafia da fonte.
      rotulo: /^TOTAL DAS RECEITAS RESULTANTES DE IMPOSTOS E TRANS?FERÊNCIAS CONSTITUCIONAIS E LEGAIS - \(III\)/,
      valor: coluna(REALIZADA),
    },
    ...SUBFUNCOES.map(([recorte, rotulo]) => ({
      indicador: 'asps',
      recorte,
      rotulo: new RegExp(`^${rotulo}$`),
      valor: coluna(EMPENHADO),
    })),
    {
      indicador: 'asps',
      recorte: 'total',
      rotulo: /^TOTAL \(XI\) = \(IV \+ V \+ VI \+ VII \+ VIII \+ IX \+ X\)$/,
      valor: coluna(EMPENHADO),
    },
    {
      indicador: 'indice_saude',
      rotulo: /^\(=\) VALOR APLICADO EM ASPS \(XVI\)/,
      valor: coluna(0),
    },
    {
      indicador: 'minimo_exigido',
      rotulo: /^Despesa Mínima a ser Aplicada em ASPS \(XVII\) = \(III\) x 15% \(LC 141\/2012\)$/,
      valor: coluna(0),
    },
    {
      indicador: 'transferencias_sus',
      recorte: 'total',
      rotulo: /^RECEITAS DE TRANSFERÊNCIAS PARA A SAÚDE \([IVXL]+\)$/,
      valor: coluna(REALIZADA),
      partes: ORIGENS,
    },
    {
      indicador: 'despesas_nao_computadas',
      rotulo: /^TOTAL DAS DESPESAS NÃO COMPUTADAS NO CÁLCULO DO MÍNIMO \([IVXL]+\)/,
      valor: coluna(EMPENHADO),
    },
    {
      indicador: 'despesa_total',
      rotulo: /^TOTAL DAS DESPESAS COM SAÚDE \([IVXL]+\) = /,
      valor: coluna(EMPENHADO),
    },
  ],
  ate_2019: [
    {
      indicador: 'receita_impostos',
      rotulo: /^TOTAL DAS RECEITAS PARA APURAÇÃO DA APLICAÇÃO EM AÇÕES E SERVIÇOS PÚBLICOS DE SAÚDE \(III\)/,
      valor: coluna(REALIZADA),
    },
    {
      indicador: 'indice_saude',
      rotulo: /^TOTAL DAS DESPESAS COM AÇÕES E SERVIÇOS PÚBLICOS DE SAÚDE \(VI\)/,
      valor: antesDoPercentual,
    },
    {
      indicador: 'transferencias_sus',
      recorte: 'total',
      rotulo: /^TRANSFERÊNCIA DE RECURSOS DO SISTEMA ÚNICO DE SAÚDE-SUS$/,
      valor: coluna(REALIZADA),
      partes: [...ORIGENS, { recorte: 'outras_receitas_sus', rotulo: /^Outras Receitas do SUS$/ }],
    },
    {
      indicador: 'despesas_nao_computadas',
      rotulo: /^TOTAL DAS DESPESAS COM SAÚDE NÃO COMPUTADAS \(V\)$/,
      valor: antesDoPercentual,
    },
    {
      indicador: 'despesa_total',
      rotulo: /^TOTAL DAS DESPESAS COM SAÚDE \(IV\)$/,
      valor: antesDoPercentual,
    },
  ],
};

// O percentual do layout antigo é uma linha à parte; no novo, também, com o empenhado na primeira célula.
const PERCENTUAL: Record<Layout, { rotulo: RegExp; celula: (celulas: string[]) => string | undefined }> = {
  desde_2020: {
    rotulo: /^PERCENTUAL DA RECEITA DE IMPOSTOS E TRANSFERÊNCIAS CONSTITUCIONAIS E LEGAIS APLICADO EM ASPS/,
    celula: coluna(0),
  },
  ate_2019: {
    rotulo: /^PERCENTUAL DE APLICAÇÃO EM AÇÕES E SERVIÇOS PÚBLICOS DE SAÚDE SOBRE A RECEITA/,
    celula: ultima,
  },
};

const MARCA_DO_LAYOUT: [Layout, RegExp][] = [
  ['desde_2020', /^\(=\) VALOR APLICADO EM ASPS/],
  ['ate_2019', /^TOTAL DAS DESPESAS COM AÇÕES E SERVIÇOS PÚBLICOS DE SAÚDE \(VI\)/],
  ['desde_2020', /^TOTAL \(XI\) = /],
  ['ate_2019', /^TOTAL DAS RECEITAS PARA APURAÇÃO DA APLICAÇÃO/],
];

export function lerDemonstrativo(html: string): LeituraDoDemonstrativo {
  const linhas = linhasDaTabela(html);
  const municipio =
    linhas
      .flat()
      .find((c) => /^MUNICÍPIO: /.test(c))
      ?.replace(/^MUNICÍPIO: /, '') ?? null;
  const ano = linhas
    .flat()
    .map((c) => /^Exercício de (\d{4})$/.exec(c))
    .find(Boolean);
  const exercicio = ano ? Number(ano[1]) : null;
  const layout = MARCA_DO_LAYOUT.find(([, marca]) => linhas.some(([rotulo]) => marca.test(rotulo!)))?.[0] ?? null;
  if (!layout)
    return { layout, municipio, exercicio, itens: [], erros: ['SIOPS: layout desconhecido do demonstrativo'] };

  const itens: ItemDoDemonstrativo[] = [];
  const erros: string[] = [];
  const ler = (celula: string | undefined, onde: string) => {
    try {
      return numero(celula);
    } catch (erro) {
      erros.push(`${onde}: ${(erro as Error).message}`);
      return null;
    }
  };

  const percentual = PERCENTUAL[layout];
  const linhaDoPercentual = linhas.find(([rotulo]) => percentual.rotulo.test(rotulo!));

  for (const regra of REGRAS[layout]) {
    const recorte = regra.recorte ?? '';
    const i = linhas.findIndex(([rotulo]) => regra.rotulo.test(rotulo!));
    if (i < 0) {
      erros.push(`SIOPS: o demonstrativo não traz a linha ${regra.indicador}${recorte ? `:${recorte}` : ''}`);
      continue;
    }
    const celulas = linhas[i]!.slice(1);
    const deIndice = regra.indicador === 'indice_saude';
    itens.push({
      indicador: regra.indicador,
      recorte,
      valor: ler(regra.valor(celulas), regra.indicador),
      percentual:
        deIndice && linhaDoPercentual ? ler(percentual.celula(linhaDoPercentual.slice(1)), 'percentual') : null,
    });
    for (const [j, parte] of (regra.partes ?? []).entries()) {
      const seguinte = linhas[i + 1 + j];
      if (!seguinte || !parte.rotulo.test(seguinte[0]!)) {
        erros.push(`SIOPS: o demonstrativo não traz a linha ${regra.indicador}:${parte.recorte}`);
        continue;
      }
      itens.push({
        indicador: regra.indicador,
        recorte: parte.recorte,
        valor: ler(regra.valor(seguinte.slice(1)), `${regra.indicador}:${parte.recorte}`),
        percentual: null,
      });
    }
  }
  return { layout, municipio, exercicio, itens, erros };
}

const comoDinheiro = (valor: string | null): Dinheiro | null => (valor === null ? null : dinheiro(valor));
const emCentavos = (valor: string | null) => (valor === null ? 0n : centavos(dinheiro(valor)));

/** As contas que o próprio demonstrativo fecha. A fonte trunca o percentual: a tolerância é de 0,01 ponto. */
export function validarDemonstrativo(
  linhas: readonly Pick<LinhaDeFinanca, 'indicador' | 'recorte' | 'valor' | 'percentual'>[],
): string[] {
  const erros: string[] = [];
  const achar = (indicador: string, recorte = '') =>
    linhas.find((l) => l.indicador === indicador && l.recorte === recorte);

  for (const indicador of ['receita_impostos', 'indice_saude']) {
    if (!achar(indicador)) erros.push(`${indicador}: o demonstrativo não traz a linha`);
  }
  const base = comoDinheiro(achar('receita_impostos')?.valor ?? null);
  const indice = achar('indice_saude');
  if (indice && indice.percentual === null) erros.push('indice_saude: sem o percentual');
  if (indice && indice.percentual !== null && indice.valor !== null && base !== null && centavos(base) > 0n) {
    // Em décimos de milésimo de ponto percentual, sem ponto flutuante.
    const conta = (centavos(dinheiro(indice.valor)) * 1_000_000n) / centavos(base);
    const fonte = centavos(dinheiro(indice.percentual)) * 100n;
    const diferenca = conta > fonte ? conta - fonte : fonte - conta;
    if (diferenca > 100n) {
      const contaTexto = `${conta / 10_000n}.${String(conta % 10_000n).padStart(4, '0')}`;
      erros.push(`indice_saude: aplicado ÷ base = ${contaTexto}%, e a fonte diz ${indice.percentual}%`);
    }
  }

  const fecharPartes = (indicador: string, rotulo: string) => {
    const total = achar(indicador, 'total');
    if (!total) return;
    const partes = linhas.filter((l) => l.indicador === indicador && l.recorte !== 'total');
    const soma = partes.reduce((s, l) => s + emCentavos(l.valor), 0n);
    if (soma !== emCentavos(total.valor)) {
      erros.push(
        `${indicador}: a soma das ${rotulo} (${deCentavos(soma)}) difere do total (${deCentavos(emCentavos(total.valor))})`,
      );
    }
  };
  fecharPartes('asps', 'subfunções');
  fecharPartes('transferencias_sus', 'origens');
  return erros;
}
