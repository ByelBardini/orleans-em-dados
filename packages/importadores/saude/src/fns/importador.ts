// O importador do FNS: repasses da União ao Fundo Municipal de Saúde, de 2018 em diante (os blocos de
// custeio e investimento da Portaria 3.992/2017). É caixa, não receita: não confere com o SIOPS.
import { centavos, deCentavos, dinheiro } from '@orleans-em-dados/contracts';
import { tabelas } from '@orleans-em-dados/db';
import {
  janelaDeAnos,
  type ConsultaImportada,
  type Importador,
  type RegistroBruto,
} from '@orleans-em-dados/importador-nucleo';
import { idExterno, ORLEANS, type LinhaDeFinanca } from '../linhas';
import { FNS, FnsClienteHttp, type ClienteFns, type ItemDoFns, type RespostaDoFns } from './cliente';

export const PRIMEIRO_EXERCICIO_DO_FNS = 2018;

const BLOCOS: Record<number, string> = { 10: 'manutencao', 11: 'estruturacao' };

// Os grupos que já apareceram em Orleans; nome novo vira o próprio nome em minúsculas, sem acento.
const GRUPOS: Record<string, string> = {
  'ATENÇÃO PRIMÁRIA': 'atencao_primaria',
  'ATENÇÃO DE MÉDIA E ALTA COMPLEXIDADE AMBULATORIAL E HOSPITALAR': 'mac',
  'ATENÇÃO ESPECIALIZADA': 'atencao_especializada',
  'ASSISTÊNCIA FARMACÊUTICA': 'assistencia_farmaceutica',
  'GESTÃO DO SUS': 'gestao_do_sus',
  'VIGILÂNCIA EM SAÚDE': 'vigilancia_em_saude',
  'APOIO FINANCEIRO EXTRAORDINÁRIO': 'apoio_extraordinario',
};

const slug = (nome: string) =>
  nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const MEDIDAS = [
  ['bruto', 'vlTotal'],
  ['desconto', 'vlDesconto'],
  ['liquido', 'vlLiquido'],
] as const;

function registrosDaResposta(resposta: RespostaDoFns, ano: number): { registros: RegistroBruto[]; erros: string[] } {
  if (!Array.isArray(resposta.resultado)) return { registros: [], erros: ['FNS: resposta sem "resultado"'] };
  const registros: RegistroBruto[] = [];
  const erros: string[] = [];
  const empurrar = (bloco: string, grupo: string, item: ItemDoFns) => {
    for (const [medida, campo] of MEDIDAS) {
      const recorte = `${bloco}:${grupo}:${medida}`;
      registros.push({
        id: recorte,
        exercicio: ano,
        recorte,
        codigo: item.codigo ?? null,
        nome: item.nome ?? null,
        valor: item[campo],
      });
    }
  };
  for (const bloco of resposta.resultado) {
    const nomeDoBloco = bloco.codigo === undefined ? undefined : BLOCOS[bloco.codigo];
    if (!nomeDoBloco) {
      erros.push(`FNS: bloco desconhecido ${String(bloco.codigo)} (${JSON.stringify(bloco.nome ?? null)})`);
      continue;
    }
    empurrar(nomeDoBloco, 'total', bloco);
    for (const grupo of bloco.repasses)
      empurrar(nomeDoBloco, GRUPOS[grupo.nome ?? ''] ?? slug(grupo.nome ?? ''), grupo);
  }
  return { registros, erros };
}

function normalizarRepasse(registro: RegistroBruto): LinhaDeFinanca {
  const periodo = String(registro.exercicio);
  const recorte = String(registro.recorte);
  return {
    idExterno: idExterno(ORLEANS, recorte, 'repasse_fns', periodo),
    periodo,
    indicador: 'repasse_fns',
    lugar: ORLEANS,
    recorte,
    valor: dinheiro(registro.valor as number),
    percentual: null,
  };
}

function validarRepasses(linhas: readonly LinhaDeFinanca[]): string[] {
  const erros: string[] = [];
  const valor = (recorte: string) => {
    const linha = linhas.find((l) => l.recorte === recorte);
    return linha?.valor === null || linha === undefined ? null : centavos(dinheiro(linha.valor));
  };
  const blocos = [...new Set(linhas.map((l) => l.recorte.split(':')[0]!))];
  for (const bloco of blocos) {
    const grupos = [
      ...new Set(linhas.filter((l) => l.recorte.startsWith(`${bloco}:`)).map((l) => l.recorte.split(':')[1]!)),
    ];
    for (const [medida] of MEDIDAS) {
      const soma = grupos
        .filter((g) => g !== 'total')
        .reduce((s, g) => s + (valor(`${bloco}:${g}:${medida}`) ?? 0n), 0n);
      const doBloco = valor(`${bloco}:total:${medida}`) ?? 0n;
      if (soma !== doBloco) {
        erros.push(
          `${bloco}: a soma dos grupos em ${medida} (${deCentavos(soma)}) difere do bloco (${deCentavos(doBloco)})`,
        );
      }
    }
    for (const grupo of grupos) {
      const [bruto, desconto, liquido] = MEDIDAS.map(([m]) => valor(`${bloco}:${grupo}:${m}`) ?? 0n);
      if (bruto! - desconto! !== liquido) {
        const nome = grupo === 'total' ? bloco : `${bloco}:${grupo}`;
        erros.push(
          `${nome}: bruto − desconto (${deCentavos(bruto! - desconto!)}) difere do líquido (${deCentavos(liquido!)})`,
        );
      }
    }
  }
  return erros;
}

function consultaDosRepasses(cliente: ClienteFns): ConsultaImportada<LinhaDeFinanca> {
  return {
    id: 900801,
    chave: 'fns_repasses',
    tabela: tabelas.saudeFinancas,
    async coletar({ ano }) {
      if (ano < PRIMEIRO_EXERCICIO_DO_FNS) {
        throw new Error(`FNS: os blocos de antes de 2018 são outros (Portaria 3.992/2017); pedido ${ano}`);
      }
      const { registros, erros } = registrosDaResposta(await cliente.repasses(ano), ano);
      return {
        filtro: { ano, sgUf: FNS.uf, coMunicipioIbge: FNS.municipio },
        totalHits: registros.length,
        registros,
        erros,
      };
    },
    normalizar: normalizarRepasse,
    validar: (_coleta, linhas) => ({ conferencia: [], erros: validarRepasses(linhas) }),
  };
}

export function criarImportadorFns({ cliente = new FnsClienteHttp() }: { cliente?: ClienteFns } = {}): Importador {
  const consultas = [consultaDosRepasses(cliente)];
  return {
    id: 'fns',
    fonte: 'fns',
    agenda: '0 8 * * *',
    // Caixa: o ano corrente muda todo mês, e o anterior ainda recebe estorno.
    anosDaRodada: (agora) => [agora.getUTCFullYear(), agora.getUTCFullYear() - 1],
    anosDaCarga: (agora, janela) =>
      consultas.map(({ chave }) => ({
        chave,
        anos: janelaDeAnos(agora, janela, { primeiro: PRIMEIRO_EXERCICIO_DO_FNS }),
      })),
    consultas,
  };
}
