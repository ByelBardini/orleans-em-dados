// Indicadores municipais do SIOPS no TabNet, por exercício: gasto com saúde por habitante e percentuais.
// Orleans e Santa Catarina, os lugares que a fonte publica com nome. A linha "Total" (o indicador
// recalculado sobre a seleção, sem o DF) não é rotulada Brasil e fica de fora.
import type { RegistroBruto } from '@orleans-em-dados/importador-nucleo';
import { idExterno, ORLEANS, SANTA_CATARINA, type LinhaDeValor } from '../linhas';
import type { CampoTabnet, TabelaTabnet } from '../tabnet';
import { SIOPS } from './cliente';

/** Valor do formulário → indicador gravado. O rótulo da coluna na resposta é o valor com espaço no lugar de "_". */
export const INDICADORES_DO_SIOPS: { campo: string; indicador: string; unidade: string }[] = [
  { campo: '2.1_D.Total_Saúde/Hab', indicador: 'despesa_por_habitante', unidade: 'reais' },
  { campo: '2.2_%D.Pessoal/D.Total', indicador: 'pessoal_na_despesa', unidade: '%' },
  { campo: '3.1_%Transf.SUS/D.Total', indicador: 'transferencias_na_despesa', unidade: '%' },
  { campo: '1.3_%Transf._para_a_Saúde_(SUS)', indicador: 'transferencias_na_receita', unidade: '%' },
  { campo: '3.2_%R.Próprios_em_Saúde-EC_29', indicador: 'recursos_proprios', unidade: '%' },
];

const POR_ROTULO = new Map(INDICADORES_DO_SIOPS.map((i) => [i.campo.replaceAll('_', ' '), i]));

const FILTROS = ['SUF', 'SCapitais', 'SMunic-BR', 'SRegião', 'SSeleção_Capitais', 'SFaixa_Pop'];
const TODAS = 'TODAS_AS_CATEGORIAS__';
const NOME_DE_SC = 'Santa Catarina';

export type RecorteDoPedido = 'municipio' | 'uf';

export function camposDosIndicadores(ano: number, recorte: RecorteDoPedido): CampoTabnet[] {
  return [
    ['Linha', recorte === 'municipio' ? 'Ano' : 'UF'],
    ['Coluna', '--Não-Ativa--'],
    ...INDICADORES_DO_SIOPS.map(({ campo }): CampoTabnet => ['Incremento', campo]),
    ['Arquivos', `indmun${String(ano).slice(-2)}.dbf`],
    ...FILTROS.map((f): CampoTabnet => [
      f,
      f === 'SMunic-BR' && recorte === 'municipio' ? SIOPS.municipioNoTabnet : TODAS,
    ]),
  ];
}

/** Uma linha da tabela → um registro por indicador; coluna desconhecida é erro, não ignorada. */
export function registrosDosIndicadores(
  tabela: TabelaTabnet,
  linha: TabelaTabnet['linhas'][number],
  lugar: string,
  ano: number,
): { registros: RegistroBruto[]; erros: string[] } {
  const registros: RegistroBruto[] = [];
  const erros: string[] = [];
  tabela.cabecalho.slice(1).forEach((rotulo, i) => {
    const conhecido = POR_ROTULO.get(rotulo);
    if (!conhecido) {
      erros.push(`SIOPS: indicador desconhecido ${JSON.stringify(rotulo)}`);
      return;
    }
    registros.push({
      id: `${lugar}:${conhecido.indicador}`,
      lugar,
      exercicio: ano,
      indicador: conhecido.indicador,
      unidade: conhecido.unidade,
      rotulo,
      valor: linha.valores[i] ?? null,
    });
  });
  return { registros, erros };
}

export function lerIndicadores(municipio: TabelaTabnet, porUf: TabelaTabnet, ano: number) {
  const registros: RegistroBruto[] = [];
  const erros: string[] = [];
  const filtro = municipio.filtros['Munic-BR'];
  if (filtro !== undefined && !filtro.startsWith(`${SIOPS.municipio} `)) {
    erros.push(`SIOPS: o TabNet filtrou ${JSON.stringify(filtro)}, não Orleans`);
  }
  if (municipio.linhas.length > 1) erros.push(`SIOPS: o TabNet devolveu ${municipio.linhas.length} linhas de Orleans`);
  const [deOrleans] = municipio.linhas;
  if (deOrleans) {
    if (deOrleans.rotulo !== String(ano))
      erros.push(`SIOPS: o TabNet devolveu o ano ${deOrleans.rotulo} na coleta de ${ano}`);
    const lidos = registrosDosIndicadores(municipio, deOrleans, ORLEANS, ano);
    registros.push(...lidos.registros);
    erros.push(...lidos.erros);
  }
  const deSc = porUf.linhas.find((l) => l.rotulo === NOME_DE_SC);
  if (deSc) {
    const lidos = registrosDosIndicadores(porUf, deSc, SANTA_CATARINA, ano);
    registros.push(...lidos.registros);
    erros.push(...lidos.erros);
  }
  return { registros, erros: [...new Set(erros)] };
}

export function normalizarIndicador(registro: RegistroBruto): LinhaDeValor {
  const periodo = String(registro.exercicio);
  const indicador = String(registro.indicador);
  const lugar = String(registro.lugar);
  return {
    idExterno: idExterno(lugar, '', indicador, periodo),
    periodo,
    indicador,
    lugar,
    recorte: '',
    valor: (registro.valor as string | null) ?? null,
    texto: null,
    unidade: String(registro.unidade),
    preliminar: false,
  };
}

export function validarIndicadores(linhas: readonly LinhaDeValor[]): string[] {
  return linhas.some((l) => l.lugar === ORLEANS) ? [] : ['siops_indicadores: o TabNet não trouxe Orleans'];
}
