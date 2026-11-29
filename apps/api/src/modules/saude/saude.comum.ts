// O que as abas do caderno de Saúde compartilham: leitura das tabelas publicadas e o CSV em formato longo.
// Os lotes vêm do mesmo leitor da Educação: o catálogo de consultas é um só.
import { consultar } from '../../lib/consultas';
import { gerarCsv, type ColunaCsv } from '../../lib/csv';

export {
  faltandoDe,
  fonteDoLote,
  lotesDeMaiorAno,
  lotesDeTodosOsAnos,
  type LoteDeEducacao as LoteDeSaude,
} from '../educacao/educacao.comum';

export type LinhaDeFinancaDaSaude = {
  coletaId: number;
  indicador: string;
  lugar: string;
  recorte: string;
  periodo: string;
  valor: number | null;
  percentual: number | null;
};

export type LinhaDeValorDaSaude = {
  coletaId: number;
  indicador: string;
  lugar: string;
  recorte: string;
  periodo: string;
  valor: number | null;
  texto: string | null;
  unidade: string;
  preliminar: boolean;
};

export const financasDaSaude = (coletaIds: readonly number[]) =>
  consultar<LinhaDeFinancaDaSaude>(
    `SELECT coleta_id AS "coletaId", indicador, lugar, recorte, periodo, valor, percentual
     FROM saude_financas_publicadas
     WHERE coleta_id = ANY($1::bigint[])`,
    [coletaIds],
  );

export const valoresDaSaude = (coletaIds: readonly number[]) =>
  consultar<LinhaDeValorDaSaude>(
    `SELECT coleta_id AS "coletaId", indicador, lugar, recorte, periodo, valor, texto, unidade, preliminar
     FROM saude_valores_publicados
     WHERE coleta_id = ANY($1::bigint[])`,
    [coletaIds],
  );

export const ORLEANS = '4211702';
export const REGIAO_CARBONIFERA = 'rs42015';
export const SANTA_CATARINA = '42';
export const BRASIL = '1';

export const NOME_DO_LUGAR: Record<string, string> = {
  [ORLEANS]: 'Orleans',
  [REGIAO_CARBONIFERA]: 'Região de Saúde Carbonífera',
  [SANTA_CATARINA]: 'Santa Catarina',
  [BRASIL]: 'Brasil',
};

export type LinhaDoCsvDeSaude = {
  indicador: string;
  lugar: string;
  recorte: string;
  ano: string;
  valor: number | string | null;
  unidade: string;
  /** `sim` no dado que a fonte declara preliminar; vazio no resto. */
  preliminar: string;
  fonte: string;
};

const COLUNAS_DO_CSV: readonly ColunaCsv[] = [
  ['indicador', 'Indicador'],
  ['lugar', 'Lugar'],
  ['recorte', 'Recorte'],
  ['ano', 'Ano'],
  ['valor', 'Valor'],
  ['unidade', 'Unidade'],
  ['preliminar', 'Preliminar'],
  ['fonte', 'Fonte'],
];

export const csvDeSaude = (linhas: readonly LinhaDoCsvDeSaude[]) => gerarCsv(COLUNAS_DO_CSV, linhas);

/** Linha de Orleans no CSV; `recorte` e `preliminar` vazios quando não se aplicam. */
export const linhaDeOrleans = (
  indicador: string,
  ano: number | string,
  valor: number | null,
  unidade: string,
  fonte: string,
  recorte = '',
): LinhaDoCsvDeSaude => ({
  indicador,
  lugar: NOME_DO_LUGAR[ORLEANS]!,
  recorte,
  ano: String(ano),
  valor,
  unidade,
  preliminar: '',
  fonte,
});

/** Sem parte ou sem total, sem percentual; zero é dado. Arredonda uma vez só, nas casas pedidas. */
export function emPercentual(parte: number | null, total: number | null, casas = 1) {
  if (parte === null || !total) return null;
  const fator = 10 ** casas;
  return Math.round((parte / total) * 100 * fator) / fator;
}
