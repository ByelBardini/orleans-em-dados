// Contas e frases do caderno de Saúde, sem DOM. A tela só formata e desenha.
import type { SaudeDinheiro } from '@orleans-em-dados/contracts';
import { formatarMeta } from './educacao';
import { moeda } from './format';
import { seloPorAnos, type DadosDoSelo } from './selos';

export type AnoDoIndiceDaSaude = NonNullable<SaudeDinheiro['indice']>['anos'][number];

// Sem casas supérfluas: "22,5%", "24,05%".
const emPercentual = (valor: number) => formatarMeta(valor, '%');

/** A frase do índice de um ano: quanto foi aplicado, a parte da receita de impostos e o mínimo. */
export function fraseDoMinimo(ano: AnoDoIndiceDaSaude): string | null {
  if (ano.percentual === null) return null;
  const aplicado = ano.aplicado === null ? '' : ` ${moeda(ano.aplicado)} em saúde,`;
  const minimo = ano.minimoExigido === null ? `o mínimo é ${ano.minimo}%` : `o mínimo era ${moeda(ano.minimoExigido)}`;
  return `Em ${ano.ano}, a Prefeitura aplicou${aplicado} ${emPercentual(ano.percentual)} da receita de impostos; ${minimo}.`;
}

/** O selo do bloco do índice: os anos iguais ao SICONFI no título; o resto, fonte única no motivo. */
export function seloDoIndice(anos: readonly AnoDoIndiceDaSaude[]): DadosDoSelo {
  return seloPorAnos('o SICONFI', [
    { anos: anos.map((a) => a.ano), conferidos: anos.filter((a) => a.conferencia === 'conferido').map((a) => a.ano) },
  ]);
}

/** Os anos em que o SIOPS e o SICONFI registram valores diferentes. */
export const anosComDiferenca = (anos: readonly AnoDoIndiceDaSaude[]) =>
  anos.filter((a) => a.conferencia === 'diferenca').map((a) => a.ano);
