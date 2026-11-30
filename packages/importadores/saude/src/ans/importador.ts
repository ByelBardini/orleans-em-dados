// ANS: beneficiários de planos de saúde por município (PDA 047), CSV em latin1 de uns 20 MB, lido em fluxo. Só
// Orleans: as faixas de sexo e idade são somadas (contagens da mesma fonte), e as linhas de outros municípios nem
// entram no bruto. SC e o Brasil seriam soma de municípios: ficam de fora. A coluna POPULACAO vem zerada e nunca é
// usada; o percentual com plano é conta da API, com a população do IBGE.
import { tabelas } from '@orleans-em-dados/db';
import type { ConsultaImportada, Importador, RegistroBruto } from '@orleans-em-dados/importador-nucleo';
import { esperarDeVerdade, type Espera, type TransporteHttp } from '../http';
import { idExterno, ORLEANS, type LinhaDeValor } from '../linhas';
import { normalizarDoTabnet } from '../datasus/quadros';

export const ANS = {
  csv: 'https://dadosabertos.ans.gov.br/FTP/PDA/taxa_de_cobertura_de_planos_de_saude-047/pda-047-taxa_cobertura.csv',
  municipio: '421170',
};

export interface ClienteAns {
  /** As linhas do CSV, sem o fim de linha. */
  csv(): AsyncIterable<string>;
}

/** Junta pedaços de texto em linhas: a linha que atravessa dois pedaços sai inteira. */
export async function* linhasDoTexto(pedacos: AsyncIterable<string>): AsyncIterable<string> {
  let resto = '';
  for await (const pedaco of pedacos) {
    const partes = (resto + pedaco).split(/\r?\n/);
    resto = partes.pop() ?? '';
    yield* partes;
  }
  if (resto) yield resto;
}

const TENTATIVAS = 4;

export class AnsClienteHttp implements ClienteAns {
  constructor(
    private readonly transporte: TransporteHttp = fetch,
    private readonly esperar: Espera = esperarDeVerdade,
  ) {}

  async *csv(): AsyncIterable<string> {
    let resposta: Response | null = null;
    for (let tentativa = 1; !resposta; tentativa++) {
      try {
        const r = await this.transporte(ANS.csv, { signal: AbortSignal.timeout(600_000) });
        if (r.ok && r.body) resposta = r;
        else if (r.status < 500 || tentativa >= TENTATIVAS) throw new Error(`ANS: HTTP ${r.status} em ${ANS.csv}`);
      } catch (erro) {
        if (tentativa >= TENTATIVAS) throw erro;
      }
      if (!resposta) await this.esperar(1000 * 2 ** tentativa);
    }
    const decodificador = new TextDecoder('latin1');
    async function* pedacos(corpo: ReadableStream<Uint8Array>) {
      for await (const bytes of corpo as unknown as AsyncIterable<Uint8Array>) {
        yield decodificador.decode(bytes, { stream: true });
      }
    }
    yield* linhasDoTexto(pedacos(resposta.body!));
  }
}

const COLUNAS = ['PERIODO', 'CD_MUNICIPIO', 'BENEF_ASSISTENCIA_MEDICA', 'BENEF_EXCLUS_ODONTOLOGICO', 'BENEF_TOTAL'];
const celulas = (linha: string) => linha.split(';').map((c) => c.replace(/^"|"$/g, ''));

function consultaDosBeneficiarios(cliente: ClienteAns): ConsultaImportada<LinhaDeValor> {
  return {
    id: 900901,
    chave: 'ans_beneficiarios',
    tabela: tabelas.saudeValores,
    async coletar() {
      const erros: string[] = [];
      let indices: Record<string, number> | null = null;
      // Por período, em inteiros: médica, odontológico e o total do arquivo.
      const somas = new Map<string, { medica: bigint; odonto: bigint; total: bigint; linhas: number }>();
      for await (const linha of cliente.csv()) {
        if (!indices) {
          const cabecalho = celulas(linha);
          const faltando = COLUNAS.filter((c) => !cabecalho.includes(c));
          if (faltando.length) {
            erros.push(...faltando.map((c) => `ANS: o arquivo não tem a coluna ${c}`));
            break;
          }
          indices = Object.fromEntries(COLUNAS.map((c) => [c, cabecalho.indexOf(c)]));
          continue;
        }
        const valores = celulas(linha);
        if (valores[indices.CD_MUNICIPIO!] !== ANS.municipio) continue;
        const periodo = valores[indices.PERIODO!]!;
        const soma = somas.get(periodo) ?? { medica: 0n, odonto: 0n, total: 0n, linhas: 0 };
        soma.medica += BigInt(valores[indices.BENEF_ASSISTENCIA_MEDICA!] || '0');
        soma.odonto += BigInt(valores[indices.BENEF_EXCLUS_ODONTOLOGICO!] || '0');
        soma.total += BigInt(valores[indices.BENEF_TOTAL!] || '0');
        soma.linhas += 1;
        somas.set(periodo, soma);
      }
      const registros: RegistroBruto[] = [];
      for (const [periodo, soma] of somas) {
        if (soma.medica + soma.odonto !== soma.total) {
          erros.push(
            `ANS: Orleans soma ${soma.total} beneficiários no total, e ${soma.medica + soma.odonto} nas duas coberturas`,
          );
        }
        for (const [recorte, valor] of [
          ['assistencia_medica', soma.medica],
          ['odontologico', soma.odonto],
        ] as const) {
          registros.push({
            id: idExterno(ORLEANS, recorte, 'beneficiarios', periodo),
            lugar: ORLEANS,
            recorte,
            indicador: 'beneficiarios',
            periodo,
            valor: String(valor),
            unidade: 'pessoas',
            preliminar: false,
            linhasSomadas: soma.linhas,
          });
        }
      }
      return { filtro: { arquivo: ANS.csv, municipio: ANS.municipio }, totalHits: registros.length, registros, erros };
    },
    normalizar: normalizarDoTabnet,
    validar: (_coleta, linhas) => ({
      conferencia: [],
      erros: linhas.some((l) => l.lugar === ORLEANS) ? [] : ['ans_beneficiarios: o arquivo não traz Orleans'],
    }),
  };
}

export function criarImportadorAns({ cliente = new AnsClienteHttp() }: { cliente?: ClienteAns } = {}): Importador {
  const consultas = [consultaDosBeneficiarios(cliente)];
  return {
    id: 'ans',
    fonte: 'ans',
    // Mensal, dia 5 às 10h: o arquivo muda poucas vezes por ano.
    agenda: '0 10 5 * *',
    anosDaRodada: (agora) => [agora.getUTCFullYear()],
    // O arquivo só tem o ano corrente: a carga é ele, para a subida do worker rodar a ANS uma vez depois do deploy,
    // sem esperar o dia 5.
    anosDaCarga: (agora) => consultas.map(({ chave }) => ({ chave, anos: [agora.getUTCFullYear()] })),
    consultas,
  };
}
