// A aba Dinheiro da Saúde: o índice de 15% (SIOPS, conferido com o SICONFI), o gasto da função 10 (DCA, conferido
// com as ações do FMS na Betha), de onde vem o dinheiro, os indicadores do SIOPS, os repasses do FNS e as ações.
// Só exercício encerrado, em reais nominais; o IPCA só corrige.
import { populacaoDoAno, type PontoDaPopulacao, type SaudeDinheiro } from '@orleans-em-dados/contracts';
import { ACOES_DE_SAUDE, conferirGastoSaude, conferirIndiceSaude } from '@orleans-em-dados/db/conferencias';
import { liquidadoDasAcoes, type LinhaDaAcao } from '../educacao/dinheiro.dao';
import { valoresDoIbge } from '../educacao/educacao.comum';
import { anoBase, corrigir, type MesDoIpca } from '../educacao/inflacao';
import { linhasDasFuncoes, totaisDasFuncoes } from '../funcoes/funcoes.dao';
import { populacaoPublicada } from '../municipio/municipio.service';
import {
  emPercentual,
  faltandoDe,
  financasDaSaude,
  fonteDoLote,
  linhaDeOrleans,
  lotesDeTodosOsAnos,
  ORLEANS,
  SANTA_CATARINA,
  valoresDaSaude,
  type LinhaDeFinancaDaSaude,
  type LinhaDeValorDaSaude,
  type LinhaDoCsvDeSaude,
  type LoteDeSaude,
} from './saude.comum';

const DEMONSTRATIVO = 'siops_demonstrativo';
const RREO = 'siconfi_saude';
const INDICADORES = 'siops_indicadores';
const FNS = 'fns_repasses';
const DCA = 'siconfi_funcoes';
const ACOES_BETHA = 'despesas';
const IPCA = 'ibge_ipca';
const TABELA_DO_IPCA = '1737';
export const CONSULTAS_DO_DINHEIRO = [DEMONSTRATIVO, RREO, INDICADORES, FNS, DCA];

const MINIMO_DA_SAUDE = 15;
const FUNCAO_DA_SAUDE = '10';

export const NOME_DO_DEMONSTRATIVO = 'SIOPS, Demonstrativo da LRF (LC 141), 6º bimestre';
export const NOME_DO_RREO = 'SICONFI, RREO Anexo 14';

type Financas = readonly LinhaDeFinancaDaSaude[];
const daLinha = (linhas: Financas, indicador: string, ano: number, recorte = '') =>
  linhas.find(
    (l) => l.indicador === indicador && l.periodo === String(ano) && l.recorte === recorte && l.lugar === ORLEANS,
  );
const valorDe = (linhas: Financas, indicador: string, ano: number, recorte = '') =>
  daLinha(linhas, indicador, ano, recorte)?.valor ?? null;
const anosDe = (linhas: readonly { periodo: string }[]) =>
  [...new Set(linhas.map((l) => Number(l.periodo)))].sort((a, b) => a - b);

const porPessoa = (valor: number, populacao: number) => Math.round((valor * 100) / populacao) / 100;

async function indice(
  demonstrativo: Financas,
  rreo: Financas,
  encerrado: (ano: number) => boolean,
): Promise<NonNullable<SaudeDinheiro['indice']>['anos']> {
  const anos = anosDe([...demonstrativo, ...rreo].filter((l) => l.indicador === 'indice_saude')).filter(encerrado);
  return Promise.all(
    anos.map(async (ano) => {
      const siops = daLinha(demonstrativo, 'indice_saude', ano);
      const siconfi = daLinha(rreo, 'indice_saude', ano);
      const { estado } = await conferirIndiceSaude(ano);
      return {
        ano,
        percentual: siops?.percentual ?? null,
        aplicado: siops?.valor ?? null,
        minimo: MINIMO_DA_SAUDE,
        minimoExigido: valorDe(demonstrativo, 'minimo_exigido', ano),
        receitaImpostos: valorDe(demonstrativo, 'receita_impostos', ano),
        siconfi: siconfi ? { percentual: siconfi.percentual, valor: siconfi.valor } : null,
        conferencia: estado,
      };
    }),
  );
}

type NivelDoGasto = 'conferido' | 'diferenca' | 'sem_betha';

/** Primeiro × último ano, os dois corrigidos. */
function crescimentoReal(anos: readonly { ano: number; corrigido: number | null }[]) {
  const [primeiro, ultimo] = [anos[0], anos.at(-1)];
  if (!primeiro || !ultimo || primeiro === ultimo || !primeiro.corrigido || ultimo.corrigido === null) return null;
  const percentual = emPercentual(ultimo.corrigido - primeiro.corrigido, primeiro.corrigido);
  return percentual === null ? null : { de: primeiro.ano, ate: ultimo.ano, percentual };
}

async function gasto(
  lote: LoteDeSaude,
  encerrado: (ano: number) => boolean,
  serie: readonly PontoDaPopulacao[],
  ipca: readonly MesDoIpca[],
): Promise<NonNullable<SaudeDinheiro['gasto']>> {
  const [linhas, totais] = await Promise.all([linhasDasFuncoes(null), totaisDasFuncoes(null)]);
  const anos = await Promise.all(
    totais
      .filter((t) => encerrado(t.ano))
      .map(async (total) => {
        const ano = total.ano;
        const funcao = linhas.find((l) => l.ano === ano && l.tipo === 'funcao' && l.codigo === FUNCAO_DA_SAUDE);
        const liquidado = funcao?.liquidado ?? null;
        const divisor = populacaoDoAno(serie, ano);
        const { estado } = await conferirGastoSaude(ano);
        const conferencia: NivelDoGasto = estado === 'sem_dca' ? 'sem_betha' : estado;
        return {
          ano,
          empenhado: funcao?.empenhado ?? null,
          liquidado,
          pago: funcao?.pago ?? null,
          conferencia,
          divisor,
          porMorador: liquidado !== null && divisor ? porPessoa(liquidado, divisor.populacao) : null,
          corrigido: corrigir(liquidado, ano, ipca),
          participacao: emPercentual(liquidado, total.liquidado),
          subfuncoes: linhas
            .filter((l) => l.ano === ano && l.tipo === 'subfuncao' && l.codigo === FUNCAO_DA_SAUDE)
            .map((l) => ({
              codigo: l.subfuncao as string,
              nome: l.nome,
              liquidado: l.liquidado,
              percentual: emPercentual(l.liquidado, liquidado),
            })),
        };
      }),
  );
  // Ano sem a função 10 na DCA não é ano do gasto da saúde.
  const comFuncao = anos.filter((a) => a.liquidado !== null);
  return {
    fonte: fonteDoLote(lote, 'SICONFI, DCA Anexo I-E, função 10, valor liquidado'),
    anos: comFuncao,
    crescimentoReal: crescimentoReal(comFuncao),
  };
}

function deOndeVem(lote: LoteDeSaude, demonstrativo: Financas, encerrado: (ano: number) => boolean) {
  const anos = anosDe(demonstrativo.filter((l) => l.indicador === 'despesa_total')).filter(encerrado);
  return {
    fonte: fonteDoLote(lote, NOME_DO_DEMONSTRATIVO),
    anos: anos.map((ano) => {
      const transferencia = (recorte: string) => valorDe(demonstrativo, 'transferencias_sus', ano, recorte);
      const outrosMunicipios = transferencia('outros_municipios');
      const outrasDoSus = transferencia('outras_receitas_sus');
      // As outras origens em centavos: municípios e, até 2019, as outras receitas do SUS.
      const outras =
        outrosMunicipios === null && outrasDoSus === null
          ? null
          : (Math.round((outrosMunicipios ?? 0) * 100) + Math.round((outrasDoSus ?? 0) * 100)) / 100;
      return {
        ano,
        despesaTotal: valorDe(demonstrativo, 'despesa_total', ano),
        proprios: valorDe(demonstrativo, 'indice_saude', ano),
        outrosRecursos: valorDe(demonstrativo, 'despesas_nao_computadas', ano),
        transferencias: {
          total: transferencia('total'),
          uniao: transferencia('uniao'),
          estado: transferencia('estado'),
          outras,
        },
      };
    }),
  };
}

function indicadores(lote: LoteDeSaude, valores: readonly LinhaDeValorDaSaude[], encerrado: (ano: number) => boolean) {
  const anos = anosDe(valores).filter(encerrado);
  const doisLugares = (indicador: string, ano: number) => {
    const ler = (lugar: string) =>
      valores.find((v) => v.indicador === indicador && v.periodo === String(ano) && v.lugar === lugar)?.valor ?? null;
    return { orleans: ler(ORLEANS), santaCatarina: ler(SANTA_CATARINA) };
  };
  return {
    fonte: fonteDoLote(lote, 'SIOPS, indicadores municipais'),
    anos: anos.map((ano) => ({
      ano,
      despesaPorHabitante: doisLugares('despesa_por_habitante', ano),
      pessoalNaDespesa: doisLugares('pessoal_na_despesa', ano),
      transferenciasNaDespesa: doisLugares('transferencias_na_despesa', ano),
      transferenciasNaReceita: doisLugares('transferencias_na_receita', ano),
      recursosProprios: doisLugares('recursos_proprios', ano),
    })),
  };
}

function fns(lote: LoteDeSaude, repasses: Financas, encerrado: (ano: number) => boolean) {
  const linhas = repasses.filter((l) => l.indicador === 'repasse_fns');
  const anos = anosDe(linhas).filter(encerrado);
  return {
    fonte: fonteDoLote(lote, 'Fundo Nacional de Saúde, repasses fundo a fundo (caixa)'),
    anos: anos.map((ano) => {
      const doAno = linhas.filter((l) => l.periodo === String(ano));
      const medidas = (base: string) => ({
        bruto: doAno.find((l) => l.recorte === `${base}:bruto`)?.valor ?? null,
        desconto: doAno.find((l) => l.recorte === `${base}:desconto`)?.valor ?? null,
        liquido: doAno.find((l) => l.recorte === `${base}:liquido`)?.valor ?? null,
      });
      const blocos = [...new Set(doAno.map((l) => l.recorte.split(':')[0]!))];
      return {
        ano,
        blocos: blocos.map((bloco) => {
          const grupos = [
            ...new Set(
              doAno
                .filter((l) => l.recorte.startsWith(`${bloco}:`))
                .map((l) => l.recorte.split(':')[1]!)
                .filter((g) => g !== 'total'),
            ),
          ];
          return {
            bloco,
            ...medidas(`${bloco}:total`),
            grupos: grupos
              .map((grupo) => ({ grupo, ...medidas(`${bloco}:${grupo}`) }))
              .sort((a, b) => (b.liquido ?? -1) - (a.liquido ?? -1)),
          };
        }),
      };
    }),
  };
}

const NATUREZAS = ['pessoal', 'custeio', 'investimento', 'outras'] as const;

function acoes(
  lote: LoteDeSaude,
  encerrado: (ano: number) => boolean,
  linhas: readonly LinhaDaAcao[],
  niveis: Map<number, NivelDoGasto>,
): NonNullable<SaudeDinheiro['acoes']> {
  const anos = [...new Set(linhas.map((a) => a.ano))].filter(encerrado);
  return {
    fonte: fonteDoLote(lote, 'Portal da Transparência, despesa por ação do Fundo Municipal de Saúde, valor liquidado'),
    anos: anos.map((ano) => {
      const total = linhas.find((a) => a.ano === ano && a.acao === null && a.natureza === null)?.liquidado ?? null;
      return {
        ano,
        total,
        totalConferido: niveis.get(ano) === 'conferido',
        acoes: linhas.flatMap((a) => (a.ano === ano && a.acao ? [{ nome: a.acao, liquidado: a.liquidado }] : [])),
        naturezas: NATUREZAS.flatMap((chave) => {
          const linha = linhas.find((a) => a.ano === ano && a.natureza === chave);
          return linha ? [{ chave, liquidado: linha.liquidado, percentual: emPercentual(linha.liquidado, total) }] : [];
        }),
      };
    }),
  };
}

export async function dinheiro(): Promise<SaudeDinheiro> {
  const lotes = await lotesDeTodosOsAnos([...CONSULTAS_DO_DINHEIRO, ACOES_BETHA, IPCA]);
  const anoCorrente = new Date().getFullYear();
  const encerrado = (ano: number) => ano < anoCorrente;
  const daChave = (chave: string) => lotes.filter((l) => l.chave === chave);

  const financas = await financasDaSaude(
    lotes.filter((l) => [DEMONSTRATIVO, RREO, FNS].includes(l.chave)).map((l) => l.coletaId),
  );
  const dosLotes = (chave: string) =>
    financas.filter((f) => daChave(chave).some((l) => Number(l.coletaId) === Number(f.coletaId)));
  const demonstrativo = dosLotes(DEMONSTRATIVO);
  const rreo = dosLotes(RREO);
  const repasses = dosLotes(FNS);
  const valoresDosIndicadores = await valoresDaSaude(daChave(INDICADORES).map((l) => l.coletaId));

  const loteDoDemonstrativo = daChave(DEMONSTRATIVO).at(-1);
  const loteDoRreo = daChave(RREO).at(-1);
  const loteDaDca = daChave(DCA)
    .filter((l) => encerrado(l.ano))
    .at(-1);
  const loteDasAcoes = daChave(ACOES_BETHA).at(-1);
  const loteDosIndicadores = daChave(INDICADORES).at(-1);
  const loteDoFns = daChave(FNS).at(-1);

  const loteDoIpca = daChave(IPCA).at(-1);
  const ipca: MesDoIpca[] = loteDoIpca
    ? (await valoresDoIbge([loteDoIpca], [TABELA_DO_IPCA])).map(({ periodo, valor }) => ({ periodo, valor }))
    : [];
  const base = anoBase(ipca);

  const anosDoIndice = loteDoDemonstrativo || loteDoRreo ? await indice(demonstrativo, rreo, encerrado) : [];
  const blocoDoGasto = loteDaDca ? await gasto(loteDaDca, encerrado, await populacaoPublicada(), ipca) : null;
  const niveis = new Map((blocoDoGasto?.anos ?? []).map((a) => [a.ano, a.conferencia]));
  const linhasDasAcoes = loteDasAcoes ? await liquidadoDasAcoes(ACOES_DE_SAUDE) : [];

  const corpo = {
    indice:
      anosDoIndice.length && (loteDoDemonstrativo ?? loteDoRreo)
        ? {
            fonte: fonteDoLote(
              (loteDoDemonstrativo ?? loteDoRreo)!,
              loteDoDemonstrativo ? NOME_DO_DEMONSTRATIVO : NOME_DO_RREO,
            ),
            fonteComparada: loteDoRreo && loteDoDemonstrativo ? fonteDoLote(loteDoRreo, NOME_DO_RREO) : null,
            anos: anosDoIndice,
          }
        : null,
    gasto: blocoDoGasto && blocoDoGasto.anos.length ? blocoDoGasto : null,
    deOndeVem: loteDoDemonstrativo ? deOndeVem(loteDoDemonstrativo, demonstrativo, encerrado) : null,
    indicadores: loteDosIndicadores ? indicadores(loteDosIndicadores, valoresDosIndicadores, encerrado) : null,
    fns: loteDoFns ? fns(loteDoFns, repasses, encerrado) : null,
    acoes: loteDasAcoes && linhasDasAcoes.length ? acoes(loteDasAcoes, encerrado, linhasDasAcoes, niveis) : null,
  };
  return {
    disponivel: Object.values(corpo).some((bloco) => bloco !== null),
    faltando: faltandoDe(CONSULTAS_DO_DINHEIRO, lotes),
    valores: 'nominais',
    inflacao:
      loteDoIpca && base !== null
        ? {
            fonte: fonteDoLote(loteDoIpca, 'IBGE, IPCA (tabela 1737), média do ano'),
            anoBase: base,
            metodo: 'ipca_medio',
          }
        : null,
    ...corpo,
  };
}

/** O CSV da aba, em formato longo; com o IPCA, as linhas `gasto_saude_reais_de_<ano-base>`. */
export function linhasDoDinheiro(d: SaudeDinheiro): LinhaDoCsvDeSaude[] {
  const linhas: LinhaDoCsvDeSaude[] = [];
  if (d.indice) {
    const { fonte, fonteComparada } = d.indice;
    for (const a of d.indice.anos) {
      linhas.push(
        linhaDeOrleans('indice_saude', a.ano, a.percentual, '%', fonte.nome),
        linhaDeOrleans('indice_saude_aplicado', a.ano, a.aplicado, 'R$', fonte.nome),
        linhaDeOrleans('indice_saude_minimo', a.ano, a.minimo, '%', 'LC 141/2012'),
        linhaDeOrleans('indice_saude_minimo_exigido', a.ano, a.minimoExigido, 'R$', fonte.nome),
        linhaDeOrleans('receita_de_impostos', a.ano, a.receitaImpostos, 'R$', fonte.nome),
      );
      if (a.siconfi && fonteComparada) {
        linhas.push(
          linhaDeOrleans('indice_saude_siconfi', a.ano, a.siconfi.percentual, '%', fonteComparada.nome),
          linhaDeOrleans('indice_saude_siconfi_aplicado', a.ano, a.siconfi.valor, 'R$', fonteComparada.nome),
        );
      }
    }
  }
  if (d.gasto) {
    const { fonte } = d.gasto;
    for (const a of d.gasto.anos) {
      linhas.push(
        linhaDeOrleans('gasto_saude_empenhado', a.ano, a.empenhado, 'R$', fonte.nome),
        linhaDeOrleans('gasto_saude', a.ano, a.liquidado, 'R$', fonte.nome),
        linhaDeOrleans('gasto_saude_pago', a.ano, a.pago, 'R$', fonte.nome),
        ...(d.inflacao
          ? [linhaDeOrleans(`gasto_saude_reais_de_${d.inflacao.anoBase}`, a.ano, a.corrigido, 'R$', fonte.nome)]
          : []),
        linhaDeOrleans('gasto_saude_por_morador', a.ano, a.porMorador, 'R$', fonte.nome),
        linhaDeOrleans('gasto_saude_participacao', a.ano, a.participacao, '%', fonte.nome),
        ...a.subfuncoes.flatMap((s) => [
          linhaDeOrleans('gasto_saude_por_subfuncao', a.ano, s.liquidado, 'R$', fonte.nome, s.codigo),
          linhaDeOrleans('gasto_saude_por_subfuncao_percentual', a.ano, s.percentual, '%', fonte.nome, s.codigo),
        ]),
      );
    }
  }
  if (d.deOndeVem) {
    const { fonte } = d.deOndeVem;
    for (const a of d.deOndeVem.anos) {
      linhas.push(
        linhaDeOrleans('despesa_total_com_saude', a.ano, a.despesaTotal, 'R$', fonte.nome),
        linhaDeOrleans('despesa_com_recursos_proprios', a.ano, a.proprios, 'R$', fonte.nome),
        linhaDeOrleans('despesa_com_outros_recursos', a.ano, a.outrosRecursos, 'R$', fonte.nome),
        ...(['total', 'uniao', 'estado', 'outras'] as const).map((origem) =>
          linhaDeOrleans('transferencias_para_a_saude', a.ano, a.transferencias[origem], 'R$', fonte.nome, origem),
        ),
      );
    }
  }
  if (d.indicadores) {
    const { fonte } = d.indicadores;
    const campos = [
      ['despesaPorHabitante', 'despesa_por_habitante', 'R$'],
      ['pessoalNaDespesa', 'pessoal_na_despesa', '%'],
      ['transferenciasNaDespesa', 'transferencias_na_despesa', '%'],
      ['transferenciasNaReceita', 'transferencias_na_receita', '%'],
      ['recursosProprios', 'recursos_proprios', '%'],
    ] as const;
    for (const a of d.indicadores.anos) {
      for (const [campo, indicador, unidade] of campos) {
        linhas.push(linhaDeOrleans(indicador, a.ano, a[campo].orleans, unidade, fonte.nome), {
          ...linhaDeOrleans(indicador, a.ano, a[campo].santaCatarina, unidade, fonte.nome),
          lugar: 'Santa Catarina',
        });
      }
    }
  }
  if (d.fns) {
    const { fonte } = d.fns;
    for (const a of d.fns.anos) {
      for (const b of a.blocos) {
        linhas.push(linhaDeOrleans('repasse_fns_liquido', a.ano, b.liquido, 'R$', fonte.nome, `${b.bloco}:total`));
        for (const g of b.grupos) {
          linhas.push(
            linhaDeOrleans('repasse_fns_liquido', a.ano, g.liquido, 'R$', fonte.nome, `${b.bloco}:${g.grupo}`),
          );
        }
      }
    }
  }
  if (d.acoes) {
    const { fonte } = d.acoes;
    for (const a of d.acoes.anos) {
      linhas.push(
        ...a.acoes.map((x) => linhaDeOrleans('gasto_saude_por_acao', a.ano, x.liquidado, 'R$', fonte.nome, x.nome)),
        ...a.naturezas.map((n) =>
          linhaDeOrleans('gasto_saude_por_natureza', a.ano, n.liquidado, 'R$', fonte.nome, n.chave),
        ),
      );
    }
  }
  return linhas;
}
