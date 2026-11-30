// A aba Cuidado da Saúde: nascimentos, mortalidade infantil, atenção primária, leitos, internações e plano de saúde.
// Orleans, a Região de Saúde Carbonífera, SC e o Brasil onde a fonte publica; nenhuma soma de municípios. As taxas
// saem de `taxas.ts`, e a mortalidade é dita primeiro em janela de 5 anos.
import { populacaoDoAno, type SaudeCuidado, type ValoresDosLugares } from '@orleans-em-dados/contracts';
import { conferirMortalidade } from '@orleans-em-dados/db/conferencias';
import { populacaoPublicada } from '../municipio/municipio.service';
import {
  BRASIL,
  faltandoDe,
  fonteDoLote,
  lotesDeMaiorAno,
  NOME_DO_LUGAR,
  ORLEANS,
  REGIAO_CARBONIFERA,
  SANTA_CATARINA,
  valoresDaSaude,
  type LinhaDeValorDaSaude,
  type LinhaDoCsvDeSaude,
} from './saude.comum';
import { janelaDeMortalidade, percentualDe, porMil, porMilMoradores } from './taxas';

const NASCIMENTOS = 'datasus_nascimentos';
const OBITOS = 'datasus_obitos_infantis';
const APS = 'aps_cobertura';
const LEITOS = 'cnes_leitos';
const INTERNACOES = 'sih_internacoes';
const PLANO = 'ans_beneficiarios';
// A checagem com o IBGE não muda número nenhum: sem ela, nada falta.
const IBGE = 'ibge_saude';
export const CONSULTAS_DO_CUIDADO = [NASCIMENTOS, OBITOS, APS, LEITOS, INTERNACOES, PLANO];

const LUGARES = {
  orleans: ORLEANS,
  regiao: REGIAO_CARBONIFERA,
  santaCatarina: SANTA_CATARINA,
  brasil: BRASIL,
} as const;

type Linhas = readonly LinhaDeValorDaSaude[];

const valorDe = (linhas: Linhas, lugar: string, indicador: string, periodo: string, recorte = '') =>
  linhas.find((l) => l.lugar === lugar && l.indicador === indicador && l.periodo === periodo && l.recorte === recorte)
    ?.valor ?? null;

const porLugar = (valor: (lugar: string) => number | null): ValoresDosLugares => ({
  orleans: valor(LUGARES.orleans),
  regiao: valor(LUGARES.regiao),
  santaCatarina: valor(LUGARES.santaCatarina),
  brasil: valor(LUGARES.brasil),
});

/** Soma das partes do quadro com estes recortes (contagens inteiras); nula se nenhuma existe. */
function somaDe(linhas: Linhas, lugar: string, periodo: string, recortes: readonly string[]) {
  const achadas = linhas.filter(
    (l) =>
      l.lugar === lugar && l.periodo === periodo && l.indicador === 'nascidos_vivos' && recortes.includes(l.recorte),
  );
  return achadas.length ? achadas.reduce((s, l) => s + (l.valor ?? 0), 0) : null;
}

const CONSULTAS_7 = ['consultas:7_ou_mais_consultas'];
const CESAREAS = ['parto:cesario'];
const ADOLESCENTES = ['idade:10_a_14_anos', 'idade:15_a_19_anos'];
const BAIXO_PESO = ['peso:menos_de_500g', 'peso:500_a_999g', 'peso:1000_a_1499_g', 'peso:1500_a_2499_g'];

const periodos = (linhas: Linhas, indicador: string) =>
  [...new Set(linhas.filter((l) => l.indicador === indicador).map((l) => l.periodo))].sort();

function nascimentos(linhas: Linhas): NonNullable<SaudeCuidado['nascimentos']>['anos'] {
  return periodos(linhas, 'nascidos_vivos').map((periodo) => {
    const total = (lugar: string) => valorDe(linhas, lugar, 'nascidos_vivos', periodo);
    const parte = (recortes: readonly string[]) =>
      porLugar((lugar) => percentualDe(somaDe(linhas, lugar, periodo, recortes), total(lugar)));
    return {
      ano: Number(periodo),
      preliminar: linhas.some((l) => l.indicador === 'nascidos_vivos' && l.periodo === periodo && l.preliminar),
      nascidos: porLugar(total),
      consultas7: parte(CONSULTAS_7),
      cesareas: parte(CESAREAS),
      maesAdolescentes: parte(ADOLESCENTES),
      baixoPeso: parte(BAIXO_PESO),
      deOrleans: {
        consultas7: somaDe(linhas, ORLEANS, periodo, CONSULTAS_7),
        cesareas: somaDe(linhas, ORLEANS, periodo, CESAREAS),
        maesAdolescentes: somaDe(linhas, ORLEANS, periodo, ADOLESCENTES),
        baixoPeso: somaDe(linhas, ORLEANS, periodo, BAIXO_PESO),
      },
    };
  });
}

async function mortalidade(obitos: Linhas, nascidos: Linhas, comIbge: boolean) {
  const anosDoLugar = (lugar: string) =>
    periodos(obitos, 'obitos_infantis').map((periodo) => ({
      ano: Number(periodo),
      obitos: valorDe(obitos, lugar, 'obitos_infantis', periodo),
      nascidos: valorDe(nascidos, lugar, 'nascidos_vivos', periodo),
      preliminar: obitos.some((l) => l.lugar === lugar && l.periodo === periodo && l.preliminar),
    }));
  const deOrleans = anosDoLugar(ORLEANS);
  const janela = janelaDeMortalidade(deOrleans);
  // A checagem é do último ano com as duas fontes: o IBGE publica o ano mais recente depois.
  let ibge: { ano: number; taxa: number } | null = null;
  let difereDoIbge: boolean | null = null;
  if (comIbge) {
    for (const { ano } of [...deOrleans].reverse()) {
      const c = await conferirMortalidade(ano);
      if (c.ibge !== null && c.taxa !== null) {
        ibge = { ano, taxa: c.ibge };
        difereDoIbge = c.estado === 'diferenca';
        break;
      }
    }
  }
  return {
    janela,
    janelaPorLugar: porLugar((lugar) => janelaDeMortalidade(anosDoLugar(lugar))?.taxa ?? null),
    anos: deOrleans.map((a) => ({ ...a, taxa: porMil(a.obitos, a.nascidos) })),
    ibge,
    difereDoIbge,
  };
}

function aps(linhas: Linhas) {
  const competencias = periodos(
    linhas.filter((l) => l.lugar === ORLEANS),
    'aps_cobertura',
  );
  const competencia = competencias.at(-1);
  if (!competencia) return null;
  return {
    competencia,
    cobertura: porLugar((lugar) => valorDe(linhas, lugar, 'aps_cobertura', competencia)),
    capacidade: valorDe(linhas, ORLEANS, 'aps_capacidade', competencia),
    populacao: valorDe(linhas, ORLEANS, 'aps_populacao', competencia),
    esf: valorDe(linhas, ORLEANS, 'aps_equipes', competencia, 'esf'),
    eap: valorDe(linhas, ORLEANS, 'aps_equipes', competencia, 'eap'),
    serie: competencias.map((c) => ({ competencia: c, cobertura: valorDe(linhas, ORLEANS, 'aps_cobertura', c) })),
  };
}

function leitos(linhas: Linhas) {
  const competencia = periodos(
    linhas.filter((l) => l.lugar === ORLEANS),
    'leitos',
  ).at(-1);
  if (!competencia) return null;
  return {
    competencia,
    existentes: porLugar((lugar) => valorDe(linhas, lugar, 'leitos', competencia, 'existentes')),
    sus: porLugar((lugar) => valorDe(linhas, lugar, 'leitos', competencia, 'sus')),
  };
}

export async function cuidado(): Promise<SaudeCuidado> {
  const lotes = await lotesDeMaiorAno([...CONSULTAS_DO_CUIDADO, IBGE]);
  const lote = (chave: string) => lotes.find((l) => l.chave === chave);
  const linhasDe = async (chave: string) => {
    const achado = lote(chave);
    return achado ? valoresDaSaude([achado.coletaId]) : [];
  };
  const [doNascimento, doObito, daAps, dosLeitos, dasInternacoes, doPlano, serie] = await Promise.all([
    linhasDe(NASCIMENTOS),
    linhasDe(OBITOS),
    linhasDe(APS),
    linhasDe(LEITOS),
    linhasDe(INTERNACOES),
    linhasDe(PLANO),
    populacaoPublicada(),
  ]);
  const moradores = (ano: number) => populacaoDoAno(serie, ano)?.populacao ?? null;

  const loteDosNascimentos = lote(NASCIMENTOS);
  const loteDosObitos = lote(OBITOS);
  const loteDaAps = lote(APS);
  const loteDosLeitos = lote(LEITOS);
  const loteDasInternacoes = lote(INTERNACOES);
  const loteDoPlano = lote(PLANO);
  const blocoDaAps = loteDaAps ? aps(daAps) : null;
  const blocoDosLeitos = loteDosLeitos ? leitos(dosLeitos) : null;
  const anoDoPlano = periodos(doPlano, 'beneficiarios').at(-1);

  const corpo: Omit<SaudeCuidado, 'disponivel' | 'faltando'> = {
    nascimentos: loteDosNascimentos
      ? {
          fonte: fonteDoLote(loteDosNascimentos, 'DATASUS, SINASC, por residência da mãe'),
          anos: nascimentos(doNascimento),
        }
      : null,
    mortalidade:
      loteDosObitos && loteDosNascimentos
        ? {
            fonte: fonteDoLote(loteDosObitos, 'DATASUS, SIM e SINASC, por residência'),
            ...(await mortalidade(doObito, doNascimento, lote(IBGE) !== undefined)),
          }
        : null,
    aps:
      loteDaAps && blocoDaAps
        ? { fonte: fonteDoLote(loteDaAps, 'Relatório da APS, Ministério da Saúde'), ...blocoDaAps }
        : null,
    leitos:
      loteDosLeitos && blocoDosLeitos
        ? { fonte: fonteDoLote(loteDosLeitos, 'DATASUS, CNES'), ...blocoDosLeitos }
        : null,
    internacoes: loteDasInternacoes
      ? {
          fonte: fonteDoLote(loteDasInternacoes, 'DATASUS, SIH, internações de residentes'),
          anos: periodos(dasInternacoes, 'internacoes').map((periodo) => {
            const ano = Number(periodo);
            const deOrleans = valorDe(dasInternacoes, ORLEANS, 'internacoes', periodo);
            return {
              ano,
              internacoes: porLugar((lugar) => valorDe(dasInternacoes, lugar, 'internacoes', periodo)),
              porMilMoradores: porMilMoradores(deOrleans, moradores(ano)),
              populacao: moradores(ano),
            };
          }),
        }
      : null,
    plano:
      loteDoPlano && anoDoPlano
        ? {
            fonte: fonteDoLote(loteDoPlano, 'ANS, beneficiários por município'),
            ano: Number(anoDoPlano),
            assistenciaMedica: valorDe(doPlano, ORLEANS, 'beneficiarios', anoDoPlano, 'assistencia_medica'),
            odontologico: valorDe(doPlano, ORLEANS, 'beneficiarios', anoDoPlano, 'odontologico'),
            populacao: moradores(Number(anoDoPlano)),
            percentual: percentualDe(
              valorDe(doPlano, ORLEANS, 'beneficiarios', anoDoPlano, 'assistencia_medica'),
              moradores(Number(anoDoPlano)),
            ),
          }
        : null,
  };
  return {
    disponivel: Object.values(corpo).some((bloco) => bloco !== null),
    faltando: faltandoDe(CONSULTAS_DO_CUIDADO, lotes),
    ...corpo,
  };
}

const linha = (
  indicador: string,
  lugar: string,
  ano: string | number,
  valor: number | null,
  unidade: string,
  fonte: string,
  preliminar = false,
  recorte = '',
): LinhaDoCsvDeSaude => ({
  indicador,
  lugar: NOME_DO_LUGAR[lugar]!,
  recorte,
  ano: String(ano),
  valor,
  unidade,
  preliminar: preliminar ? 'sim' : '',
  fonte,
});

const CAMPOS_DOS_LUGARES = Object.entries(LUGARES) as [keyof ValoresDosLugares, string][];

/** O CSV da aba, em formato longo, com o dado preliminar numa coluna. */
export function linhasDoCuidado(c: SaudeCuidado): LinhaDoCsvDeSaude[] {
  const linhas: LinhaDoCsvDeSaude[] = [];
  const porLugares = (
    indicador: string,
    ano: string | number,
    valores: ValoresDosLugares,
    unidade: string,
    fonte: string,
    preliminar = false,
  ) =>
    CAMPOS_DOS_LUGARES.forEach(([campo, lugar]) => {
      if (valores[campo] !== null)
        linhas.push(linha(indicador, lugar, ano, valores[campo], unidade, fonte, preliminar));
    });
  if (c.nascimentos) {
    const { fonte } = c.nascimentos;
    for (const a of c.nascimentos.anos) {
      porLugares('nascidos_vivos', a.ano, a.nascidos, 'pessoas', fonte.nome, a.preliminar);
      porLugares('pre_natal_7_ou_mais_consultas', a.ano, a.consultas7, '%', fonte.nome, a.preliminar);
      porLugares('partos_cesareos', a.ano, a.cesareas, '%', fonte.nome, a.preliminar);
      porLugares('maes_de_10_a_19_anos', a.ano, a.maesAdolescentes, '%', fonte.nome, a.preliminar);
      porLugares('nascidos_abaixo_de_2500g', a.ano, a.baixoPeso, '%', fonte.nome, a.preliminar);
    }
  }
  if (c.mortalidade) {
    const { fonte, janela, anos } = c.mortalidade;
    if (janela) {
      linhas.push(
        linha(
          'mortalidade_infantil_5_anos',
          ORLEANS,
          `${janela.de}-${janela.ate}`,
          janela.taxa,
          'por mil nascidos vivos',
          fonte.nome,
          janela.preliminar,
        ),
        linha(
          'obitos_infantis_5_anos',
          ORLEANS,
          `${janela.de}-${janela.ate}`,
          janela.obitos,
          'pessoas',
          fonte.nome,
          janela.preliminar,
        ),
      );
    }
    for (const a of anos) {
      linhas.push(
        linha('mortalidade_infantil', ORLEANS, a.ano, a.taxa, 'por mil nascidos vivos', fonte.nome, a.preliminar),
      );
    }
  }
  if (c.aps) {
    const { fonte, serie } = c.aps;
    for (const s of serie) linhas.push(linha('cobertura_aps', ORLEANS, s.competencia, s.cobertura, '%', fonte.nome));
  }
  if (c.leitos) {
    const { fonte, competencia, existentes, sus } = c.leitos;
    porLugares('leitos_existentes', competencia, existentes, 'leitos', fonte.nome);
    porLugares('leitos_sus', competencia, sus, 'leitos', fonte.nome);
  }
  if (c.internacoes) {
    const { fonte } = c.internacoes;
    for (const a of c.internacoes.anos) {
      porLugares('internacoes_de_residentes', a.ano, a.internacoes, 'internações', fonte.nome);
      linhas.push(
        linha('internacoes_por_mil_moradores', ORLEANS, a.ano, a.porMilMoradores, 'por mil moradores', fonte.nome),
      );
    }
  }
  if (c.plano) {
    const { fonte, ano } = c.plano;
    linhas.push(
      linha('beneficiarios_assistencia_medica', ORLEANS, ano, c.plano.assistenciaMedica, 'pessoas', fonte.nome),
      linha('beneficiarios_odontologico', ORLEANS, ano, c.plano.odontologico, 'pessoas', fonte.nome),
      linha('com_plano_de_saude', ORLEANS, ano, c.plano.percentual, '%', fonte.nome),
    );
  }
  return linhas;
}
