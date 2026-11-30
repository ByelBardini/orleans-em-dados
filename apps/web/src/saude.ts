// Contas e frases do caderno de Saúde, sem DOM. A tela só formata e desenha.
import type { SaudeCuidado, SaudeDinheiro } from '@orleans-em-dados/contracts';
import type { ValoresDosLugares } from '@orleans-em-dados/contracts';
import { formatarMeta, formatarValor, LUGARES_DA_SAUDE } from './educacao';
import { moeda, numero } from './format';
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

export type JanelaDaMortalidade = NonNullable<NonNullable<SaudeCuidado['mortalidade']>['janela']>;

/** A frase da mortalidade em 5 anos: o número absoluto ao lado da taxa. */
export const fraseDaJanela = ({ de, ate, obitos, nascidos, taxa }: JanelaDaMortalidade) =>
  `Entre ${de} e ${ate}, ${numero(obitos)} ${obitos === 1 ? 'óbito' : 'óbitos'} de menores de 1 ano em ${numero(nascidos)} nascidos vivos: ${taxa === null ? 'sem taxa' : `${formatarValor(taxa, 'indice', 2)} por mil nascidos`}.`;

export const AVISO_DE_PRELIMINAR = 'dado preliminar, pode mudar quando o Ministério da Saúde fechar o ano';

/** A resposta da manchete do Resumo: aplicar o mínimo ou mais é cumprir. */
export const respostaDoMinimo = (percentual: number, minimo: number) => (percentual >= minimo ? 'Sim.' : 'Não.');

/** Os lugares com dado, na ordem da Saúde: o lugar nulo sai, sem virar zero. */
export const lugaresPresentes = (valores: ValoresDosLugares) =>
  LUGARES_DA_SAUDE.flatMap((l) => {
    const valor = valores[l.chave as keyof ValoresDosLugares];
    return valor === null ? [] : [{ ...l, valor }];
  });

// A escala justa de um gráfico de linha: um passo abaixo do menor e acima do maior valor, em passos redondos, para a
// diferença entre os lugares aparecer. A escala que não começa em zero é escrita pelo gráfico.
export function escalaJusta(valores: readonly number[], passo: number) {
  if (!valores.length) return { min: 0, max: passo };
  const min = Math.max(0, Math.floor(Math.min(...valores) / passo) * passo - passo);
  return { min, max: Math.ceil(Math.max(...valores) / passo) * passo + passo };
}
