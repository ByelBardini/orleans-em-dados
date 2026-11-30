// O importador do SIOPS: o Demonstrativo da LRF do 6º bimestre (o índice de 15% da LC 141, a base, o mínimo,
// as subfunções e as transferências), conferido depois com o RREO Anexo 14 do SICONFI (packages/db/src/conferencia).
import { tabelas } from '@orleans-em-dados/db';
import { janelaDeAnos, type ConsultaImportada, type Importador } from '@orleans-em-dados/importador-nucleo';
import { idExterno, ORLEANS, type LinhaDeFinanca, type LinhaDeValor } from '../linhas';
import { SIOPS, SiopsClienteHttp, type ClienteSiops } from './cliente';
import { lerDemonstrativo, validarDemonstrativo } from './demonstrativo';
import { camposDosIndicadores, lerIndicadores, normalizarIndicador, validarIndicadores } from './indicadores';

/** O primeiro exercício do histórico. A página existe desde 2003, mas a LC 141 é de 2012. */
export const PRIMEIRO_EXERCICIO_DO_SIOPS = 2013;

// O demonstrativo do 6º bimestre vence em 30 de janeiro e é homologado até março: a rodada segue a do
// SICONFI, para o índice e a conferência chegarem juntos.
const ULTIMO_MES_SEM_O_EXERCICIO = 3; // abril, com janeiro = 0

const ultimoExercicio = (agora: Date) =>
  agora.getUTCMonth() > ULTIMO_MES_SEM_O_EXERCICIO ? agora.getUTCFullYear() - 1 : agora.getUTCFullYear() - 2;

function normalizarItem(registro: Record<string, unknown>): LinhaDeFinanca {
  const periodo = String(registro.exercicio);
  const indicador = String(registro.indicador);
  const recorte = String(registro.recorte);
  return {
    idExterno: idExterno(ORLEANS, recorte, indicador, periodo),
    periodo,
    indicador,
    lugar: ORLEANS,
    recorte,
    valor: (registro.valor as string | null) ?? null,
    percentual: (registro.percentual as string | null) ?? null,
  };
}

function consultaDoDemonstrativo(cliente: ClienteSiops): ConsultaImportada<LinhaDeFinanca> {
  return {
    id: 900601,
    chave: 'siops_demonstrativo',
    tabela: tabelas.saudeFinancas,
    async coletar({ ano }) {
      const leitura = lerDemonstrativo(await cliente.demonstrativo(ano));
      const erros = [...leitura.erros];
      if (leitura.municipio !== 'Orleans') {
        erros.push(`SIOPS: o demonstrativo é de ${JSON.stringify(leitura.municipio)}, não de Orleans`);
      }
      if (leitura.exercicio !== ano) {
        erros.push(`SIOPS: o demonstrativo é do exercício ${String(leitura.exercicio)}; pedido ${ano}`);
      }
      const registros = leitura.itens.map((item) => ({
        ...item,
        id: `${item.indicador}:${item.recorte}`,
        exercicio: leitura.exercicio ?? ano,
        layout: leitura.layout,
      }));
      return {
        filtro: { cmbAno: ano, cmbUF: SIOPS.uf, cmbPeriodo: SIOPS.sextoBimestre, cmbMunicipio: SIOPS.municipio },
        totalHits: registros.length,
        registros,
        erros,
      };
    },
    normalizar: normalizarItem,
    validar: (_coleta, linhas) => ({ conferencia: [], erros: validarDemonstrativo(linhas) }),
  };
}

// Os indicadores do TabNet, por exercício: uma consulta de Orleans (linha Ano) e uma por UF (a de SC).
function consultaDosIndicadores(cliente: ClienteSiops): ConsultaImportada<LinhaDeValor> {
  return {
    id: 900602,
    chave: 'siops_indicadores',
    tabela: tabelas.saudeValores,
    async coletar({ ano }) {
      const municipio = await cliente.indicadores(camposDosIndicadores(ano, 'municipio'));
      const porUf = await cliente.indicadores(camposDosIndicadores(ano, 'uf'));
      const { registros, erros } = lerIndicadores(municipio, porUf, ano);
      return {
        filtro: { Arquivos: `indmun${String(ano).slice(-2)}.dbf`, 'SMunic-BR': SIOPS.municipioNoTabnet },
        totalHits: registros.length,
        registros,
        erros,
      };
    },
    normalizar: normalizarIndicador,
    validar: (_coleta, linhas) => ({ conferencia: [], erros: validarIndicadores(linhas) }),
  };
}

export function criarImportadorSiops({
  cliente = new SiopsClienteHttp(),
}: { cliente?: ClienteSiops } = {}): Importador {
  const consultas = [consultaDoDemonstrativo(cliente), consultaDosIndicadores(cliente)];
  return {
    id: 'siops',
    fonte: 'siops',
    agenda: '0 7 * * *',
    anosDaRodada: (agora) => {
      const ultimo = ultimoExercicio(agora);
      return [ultimo, ultimo - 1];
    },
    anosDaCarga: (agora, janela) =>
      consultas.map(({ chave }) => ({
        chave,
        anos: janelaDeAnos(agora, janela, { primeiro: PRIMEIRO_EXERCICIO_DO_SIOPS, ultimo: ultimoExercicio(agora) }),
      })),
    consultas,
  };
}
