// O Resumo da Saúde: as perguntas principais, com o último ano de cada número. Sem SQL próprio: chama as abas Dinheiro
// e Cuidado e escolhe. `faltando` é só o que muda um número daqui.
import type { SaudeResumo } from '@orleans-em-dados/contracts';
import { cuidado } from './cuidado.service';
import { dinheiro } from './dinheiro.service';
import { linhaDeOrleans, type LinhaDoCsvDeSaude } from './saude.comum';
import { percentualDe } from './taxas';

const CONSULTAS = [
  'siops_demonstrativo',
  'siconfi_saude',
  'siconfi_funcoes',
  'datasus_nascimentos',
  'datasus_obitos_infantis',
  'aps_cobertura',
];

const ultimo = <T>(lista: readonly T[], tem: (item: T) => boolean) => [...lista].reverse().find(tem);

export async function resumo(): Promise<SaudeResumo> {
  const [d, c] = await Promise.all([dinheiro(), cuidado()]);
  const indice = ultimo(d.indice?.anos ?? [], (a) => a.percentual !== null);
  const gasto = ultimo(d.gasto?.anos ?? [], (a) => a.liquidado !== null);
  const deOndeVem = ultimo(d.deOndeVem?.anos ?? [], (a) => a.despesaTotal !== null && a.proprios !== null);
  // O último ano com dado final: o preliminar muda.
  const nascimentos = ultimo(c.nascimentos?.anos ?? [], (a) => !a.preliminar && a.consultas7.orleans !== null);
  const janela = c.mortalidade?.janela;
  const corpo = {
    minimo: indice
      ? {
          ano: indice.ano,
          percentual: indice.percentual!,
          minimo: indice.minimo,
          conferencia: indice.conferencia,
          serie: (d.indice?.anos ?? []).map((a) => ({
            ano: a.ano,
            percentual: a.percentual,
            conferencia: a.conferencia,
          })),
        }
      : null,
    gasto: gasto
      ? {
          ano: gasto.ano,
          liquidado: gasto.liquidado!,
          porMorador: gasto.porMorador,
          conferencia: gasto.conferencia,
          serie: (d.gasto?.anos ?? []).map((a) => ({ ano: a.ano, porMorador: a.porMorador })),
        }
      : null,
    deOndeVem: deOndeVem
      ? {
          ano: deOndeVem.ano,
          despesaTotal: deOndeVem.despesaTotal!,
          proprios: deOndeVem.proprios!,
          percentualProprio: percentualDe(deOndeVem.proprios, deOndeVem.despesaTotal),
        }
      : null,
    preNatal: nascimentos
      ? {
          ano: nascimentos.ano,
          percentual: nascimentos.consultas7.orleans!,
          consultas7: nascimentos.deOrleans.consultas7,
          nascidos: nascimentos.nascidos.orleans,
          lugares: nascimentos.consultas7,
        }
      : null,
    mortalidade:
      janela && janela.taxa !== null
        ? {
            de: janela.de,
            ate: janela.ate,
            taxa: janela.taxa,
            obitos: janela.obitos,
            nascidos: janela.nascidos,
            preliminar: janela.preliminar,
            lugares: c.mortalidade!.janelaPorLugar,
          }
        : null,
    aps:
      c.aps && c.aps.cobertura.orleans !== null
        ? {
            competencia: c.aps.competencia,
            cobertura: c.aps.cobertura.orleans,
            esf: c.aps.esf,
            lugares: c.aps.cobertura,
          }
        : null,
  };
  return {
    disponivel: Object.values(corpo).some((cartao) => cartao !== null),
    faltando: [...d.faltando, ...c.faltando].filter((chave) => CONSULTAS.includes(chave)),
    ...corpo,
  };
}

/** O CSV do resumo: um número por cartão. */
export function linhasDoResumo(r: SaudeResumo): LinhaDoCsvDeSaude[] {
  return [
    ...(r.minimo ? [linhaDeOrleans('indice_saude', r.minimo.ano, r.minimo.percentual, '%', 'SIOPS')] : []),
    ...(r.gasto
      ? [
          linhaDeOrleans('gasto_saude', r.gasto.ano, r.gasto.liquidado, 'R$', 'SICONFI, DCA'),
          linhaDeOrleans('gasto_saude_por_morador', r.gasto.ano, r.gasto.porMorador, 'R$', 'SICONFI, DCA e IBGE'),
        ]
      : []),
    ...(r.deOndeVem
      ? [linhaDeOrleans('despesa_com_recursos_proprios', r.deOndeVem.ano, r.deOndeVem.percentualProprio, '%', 'SIOPS')]
      : []),
    ...(r.preNatal
      ? [linhaDeOrleans('pre_natal_7_ou_mais_consultas', r.preNatal.ano, r.preNatal.percentual, '%', 'DATASUS, SINASC')]
      : []),
    ...(r.mortalidade
      ? [
          {
            ...linhaDeOrleans(
              'mortalidade_infantil_5_anos',
              `${r.mortalidade.de}-${r.mortalidade.ate}`,
              r.mortalidade.taxa,
              'por mil nascidos vivos',
              'DATASUS, SIM e SINASC',
            ),
            preliminar: r.mortalidade.preliminar ? 'sim' : '',
          },
        ]
      : []),
    ...(r.aps ? [linhaDeOrleans('cobertura_aps', r.aps.competencia, r.aps.cobertura, '%', 'Relatório da APS')] : []),
  ];
}
