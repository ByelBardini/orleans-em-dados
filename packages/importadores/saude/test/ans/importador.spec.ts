import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorAns, linhasDoTexto, type ClienteAns } from '../../src/ans/importador';
import type { LinhaDeValor } from '../../src/linhas';

const CABECALHO =
  'PERIODO;CD_MUNICIPIO;NM_MUNICIPIO;CD_UF;SG_UF;CD_RM;NM_RM;SEXO;FAIXA_ETARIA;BENEF_ASSISTENCIA_MEDICA;BENEF_EXCLUS_ODONTOLOGICO;BENEF_TOTAL;POPULACAO;TX_COBERT_ASSISTENCIA_MEDICA;TX_COBERT_EXCLUSIVAMENTE_ODONTOLOGICO;TX_COBERT_TOTAL';

// Valores fictícios; a população vem zerada, como no arquivo real.
const linha = (
  municipio: string,
  sexo: string,
  faixa: string,
  medica: number,
  odonto: number,
  total = medica + odonto,
) =>
  `"2026";"${municipio}";"Nome";"42";"SC";"00000";"Fora";"${sexo}";"${faixa}";"${medica}";"${odonto}";"${total}";"0";0,0000;0,0000;0,0000`;

const ARQUIVO = [
  CABECALHO,
  linha('421170', 'FEMININO', 'Até 1 ano', 10, 2),
  linha('421170', 'MASCULINO', '1 a 4 anos', 20, 3),
  linha('420460', 'FEMININO', 'Até 1 ano', 999, 99),
];

class ClienteAnsFake implements ClienteAns {
  constructor(private linhas: string[]) {}
  async *csv() {
    yield* this.linhas;
  }
}

async function rodar(linhas = ARQUIVO) {
  const consulta = criarImportadorAns({ cliente: new ClienteAnsFake(linhas) })
    .consultas[0]! as ConsultaImportada<LinhaDeValor>;
  const coleta = await consulta.coletar({ ano: 2026 });
  const normalizadas = coleta.registros.map((r) => consulta.normalizar(r));
  return { consulta, coleta, linhas: normalizadas, validacao: consulta.validar(coleta, normalizadas) };
}

describe('declaração do importador da ANS', () => {
  it('a consulta ans_beneficiarios usa o id e a chave do catálogo, com agenda mensal', () => {
    const importador = criarImportadorAns({ cliente: new ClienteAnsFake([]) });

    expect([importador.id, importador.fonte, importador.agenda]).toEqual(['ans', 'ans', '0 10 5 * *']);
    expect(importador.consultas.map((c) => [c.id, c.chave])).toEqual([[900901, 'ans_beneficiarios']]);
  });

  // Regressão: sem carga, a ANS só rodava no dia 5 depois do deploy, e o bloco do plano ficava vazio (29/11/2026).
  it('a carga do histórico é o ano corrente, para a subida do worker rodar o arquivo uma vez, qualquer que seja a janela', () => {
    const importador = criarImportadorAns({ cliente: new ClienteAnsFake([]) });

    expect(importador.anosDaCarga?.(new Date('2026-11-28T12:00:00.000Z'), 10)).toEqual([
      { chave: 'ans_beneficiarios', anos: [2026] },
    ]);
  });
});

describe('consulta ans_beneficiarios', () => {
  it('soma as faixas de Orleans em assistência médica e exclusivamente odontológico', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(linhas).toEqual([
      {
        idExterno: '4211702:assistencia_medica:beneficiarios:2026',
        periodo: '2026',
        indicador: 'beneficiarios',
        lugar: '4211702',
        recorte: 'assistencia_medica',
        valor: '30',
        texto: null,
        unidade: 'pessoas',
        preliminar: false,
      },
      {
        idExterno: '4211702:odontologico:beneficiarios:2026',
        periodo: '2026',
        indicador: 'beneficiarios',
        lugar: '4211702',
        recorte: 'odontologico',
        valor: '5',
        texto: null,
        unidade: 'pessoas',
        preliminar: false,
      },
    ]);
  });

  it('as linhas de outros municípios ficam de fora, nem no bruto', async () => {
    const { coleta } = await rodar();

    expect(JSON.stringify(coleta.registros)).not.toContain('420460');
  });

  it('a coluna POPULACAO, zerada, nunca é usada', async () => {
    const { linhas } = await rodar();

    expect(linhas.some((l) => l.indicador.includes('popula'))).toBe(false);
  });

  it('arquivo sem a coluna de município é erro da coleta', async () => {
    const { coleta } = await rodar([CABECALHO.replace('CD_MUNICIPIO', 'CODIGO'), linha('421170', 'F', 'x', 1, 1)]);

    expect(coleta.erros).toContain('ANS: o arquivo não tem a coluna CD_MUNICIPIO');
  });

  it('total de beneficiários diferente da soma das duas coberturas é erro da coleta', async () => {
    const { coleta } = await rodar([CABECALHO, linha('421170', 'FEMININO', 'Até 1 ano', 10, 2, 13)]);

    expect(coleta.erros).toContain('ANS: Orleans soma 13 beneficiários no total, e 12 nas duas coberturas');
  });

  it('arquivo sem Orleans é recusado na validação', async () => {
    const { validacao } = await rodar([CABECALHO, linha('420460', 'FEMININO', 'Até 1 ano', 1, 1)]);

    expect(validacao.erros).toEqual(['ans_beneficiarios: o arquivo não traz Orleans']);
  });
});

describe('linhasDoTexto', () => {
  it('quebra os pedaços em linhas, inclusive a que atravessa dois pedaços', async () => {
    async function* pedacos() {
      yield 'a;b\r\nc;';
      yield 'd\r\ne;f';
    }

    const linhas: string[] = [];
    for await (const linha of linhasDoTexto(pedacos())) linhas.push(linha);

    expect(linhas).toEqual(['a;b', 'c;d', 'e;f']);
  });
});
