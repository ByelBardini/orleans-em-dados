// As linhas que os importadores da saúde gravam: `saude_financas` (dinheiro) e `saude_valores` (o resto).
// `id_externo` é `lugar:recorte:indicador:periodo`. Vocabulário em docs/context/saude.md.

export const ORLEANS = '4211702';
export const REGIAO_CARBONIFERA = 'rs42015';
export const SANTA_CATARINA = '42';
export const BRASIL = '1';

export type LinhaDeFinanca = {
  idExterno: string;
  periodo: string;
  indicador: string;
  lugar: string;
  recorte: string;
  valor: string | null;
  percentual: string | null;
};

export type LinhaDeValor = {
  idExterno: string;
  periodo: string;
  indicador: string;
  lugar: string;
  recorte: string;
  valor: string | null;
  texto: string | null;
  unidade: string;
  preliminar: boolean;
};

export const idExterno = (lugar: string, recorte: string, indicador: string, periodo: string) =>
  `${lugar}:${recorte}:${indicador}:${periodo}`;
