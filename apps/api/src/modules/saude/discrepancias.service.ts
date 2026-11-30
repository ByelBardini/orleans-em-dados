// O que as fontes da saúde registram de diferente, em todos os exercícios: o índice no SIOPS e no SICONFI, a função 10
// e as ações do FMS, e a despesa total do SIOPS ao lado da função 10. Visões diferentes ficam lado a lado, nunca
// somadas, e nada aqui afirma causa. Fora de /api/discrepancias?ano e da conta do ano.
import type { SaudeDiscrepancias } from '@orleans-em-dados/contracts';
import { conferirGastoSaude, conferirIndiceSaude, conferirMortalidade } from '@orleans-em-dados/db/conferencias';
import { consultar } from '../../lib/consultas';
import { NOME_DO_DEMONSTRATIVO, NOME_DO_RREO } from './dinheiro.service';
import {
  faltandoDe,
  financasDaSaude,
  fonteDoLote,
  lotesDeMaiorAno,
  lotesDeTodosOsAnos,
  ORLEANS,
  type LoteDeSaude,
} from './saude.comum';

type Grupo = SaudeDiscrepancias['grupos'][number];
type Caso = Grupo['casos'][number];
type Lado = Caso['a'];

const DEMONSTRATIVO = 'siops_demonstrativo';
const RREO = 'siconfi_saude';
const DCA = 'siconfi_funcoes';
const CONSULTAS = [DEMONSTRATIVO, RREO, DCA];

const NOME_DA_ETAPA = { empenhado: 'Empenhado', liquidado: 'Liquidado', pago: 'Pago' } as const;
const NOME_DA_DCA = 'SICONFI, DCA Anexo I-E';

export const NOTA_SEM_VALOR = 'Sem valor para comparar em uma das fontes.';
const NOTA_SO_PERCENTUAL = 'O valor aplicado é o mesmo; o percentual difere em mais de 0,01 ponto.';

const emCentavos = (valor: number) => Math.round(valor * 100);
const soValor = (valor: number | null): Lado => ({ valor, percentual: null });
const presente = <T>(caso: T | null): caso is T => caso !== null;

/** Valor diferente é caso; valor igual não. Com um lado sem valor e o outro com, o caso sai sem diferença, com a nota. */
function casoDe(ano: number, item: string, a: Lado, b: Lado): Caso | null {
  if (a.valor !== null && b.valor !== null) {
    const diferenca = emCentavos(a.valor) - emCentavos(b.valor);
    if (diferenca === 0) return null;
    return { ano, item, a, b, diferenca: Math.abs(diferenca) / 100, maior: diferenca > 0 ? 'a' : 'b', nota: null };
  }
  if (a.valor === null && b.valor === null) return null;
  return { ano, item, a, b, diferenca: null, maior: null, nota: NOTA_SEM_VALOR };
}

const funcao10Empenhada = () =>
  consultar<{ ano: number; valor: number }>(
    `SELECT ano, sum(valor) AS valor
     FROM siconfi_funcoes_publicadas
     WHERE tipo = 'funcao' AND funcao_codigo = '10' AND etapa = 'empenhado'
     GROUP BY ano
     ORDER BY ano`,
    [],
  );

const anosDosObitos = () =>
  consultar<{ periodo: string }>(
    `SELECT DISTINCT periodo FROM saude_valores_publicados
     WHERE indicador = 'obitos_infantis' AND lugar = '4211702' AND recorte = ''
     ORDER BY periodo`,
    [],
  );

/** A taxa feita com o SIM e o SINASC × a do IBGE, só nos anos em que diferem além de 0,01. */
async function casosDaMortalidade(): Promise<Caso[]> {
  const conferencias = await Promise.all(
    (await anosDosObitos()).map(({ periodo }) => conferirMortalidade(Number(periodo))),
  );
  return conferencias.flatMap((c) =>
    c.estado === 'diferenca'
      ? [casoDe(c.ano, 'Mortalidade infantil, por mil nascidos vivos', soValor(c.taxa), soValor(c.ibge))].filter(
          presente,
        )
      : [],
  );
}

const lado = (coluna: string, lote: LoteDeSaude, nome: string): Grupo['fonteA'] => ({
  coluna,
  lado: `no ${coluna}`,
  ...fonteDoLote(lote, nome),
});

export async function discrepanciasDaSaude(): Promise<SaudeDiscrepancias> {
  const lotes = await lotesDeTodosOsAnos(CONSULTAS);
  const faltando = faltandoDe(CONSULTAS, lotes);
  if (faltando.length === CONSULTAS.length) return { disponivel: false, faltando, grupos: [] };

  const daChave = (chave: string) => lotes.filter((l) => l.chave === chave);
  const [loteDoSiops, loteDoRreo, loteDaDca] = [daChave(DEMONSTRATIVO)[0], daChave(RREO)[0], daChave(DCA)[0]];
  const anosDoSiops = daChave(DEMONSTRATIVO).map((l) => l.ano);
  const anosDoRreo = daChave(RREO).map((l) => l.ano);
  const anosDaDca = daChave(DCA).map((l) => l.ano);

  const indices = (
    await Promise.all(
      anosDoSiops
        .filter((ano) => anosDoRreo.includes(ano))
        .map(async (ano) => {
          const c = await conferirIndiceSaude(ano);
          if (c.estado !== 'diferenca') return null;
          const a = { valor: c.siops.valor, percentual: c.siops.percentual };
          const b = { valor: c.siconfi.valor, percentual: c.siconfi.percentual };
          return (
            casoDe(ano, 'Aplicado em saúde', a, b) ?? {
              ano,
              item: 'Aplicado em saúde',
              a,
              b,
              diferenca: null,
              maior: null,
              nota: NOTA_SO_PERCENTUAL,
            }
          );
        }),
    )
  ).filter(presente);

  const gasto = (await Promise.all(anosDaDca.map(conferirGastoSaude))).flatMap((c) =>
    c.estado === 'diferenca'
      ? c.etapas.map((e) => casoDe(c.ano, NOME_DA_ETAPA[e.etapa], soValor(e.dca), soValor(e.betha))).filter(presente)
      : [],
  );

  const financas = loteDoSiops ? await financasDaSaude(daChave(DEMONSTRATIVO).map((l) => l.coletaId)) : [];
  const funcao10 = loteDaDca ? await funcao10Empenhada() : [];
  const total = anosDoSiops
    .filter((ano) => funcao10.some((f) => f.ano === ano))
    .map((ano) => {
      const doSiops = financas.find(
        (f) => f.indicador === 'despesa_total' && f.periodo === String(ano) && f.lugar === ORLEANS && f.recorte === '',
      );
      if (!doSiops) return null;
      return casoDe(
        ano,
        'Despesa total com saúde (empenhada)',
        soValor(doSiops.valor),
        soValor(funcao10.find((f) => f.ano === ano)!.valor),
      );
    })
    .filter(presente);

  const [loteDaBetha] = gasto.length ? await lotesDeMaiorAno(['despesas']) : [];
  const mortalidade = await casosDaMortalidade();
  const [loteDosObitos, loteDoIbge] = mortalidade.length
    ? await lotesDeMaiorAno(['datasus_obitos_infantis', 'ibge_saude'])
    : [];
  const grupos: (Grupo | null)[] = [
    indices.length && loteDoSiops && loteDoRreo
      ? {
          id: 'indices',
          rotulo: 'Índice de 15%: SIOPS × SICONFI',
          explicacao:
            'O valor aplicado em ações e serviços públicos de saúde, no demonstrativo do SIOPS e no Anexo 14 do RREO, no SICONFI. Entra o ano em que o valor difere, ou em que o percentual difere em mais de 0,01 ponto (o SIOPS trunca o percentual; o SICONFI arredonda).',
          fonteA: lado('SIOPS', loteDoSiops, NOME_DO_DEMONSTRATIVO),
          fonteB: lado('SICONFI', loteDoRreo, NOME_DO_RREO),
          casos: indices,
        }
      : null,
    gasto.length && loteDaDca && loteDaBetha
      ? {
          id: 'gasto',
          rotulo: 'Função 10: SICONFI × Portal da Transparência',
          explicacao:
            'A função 10 da DCA e a soma das ações do Fundo Municipal de Saúde no Portal da Transparência (consulta 57170), em cada etapa. As etapas não se somam.',
          fonteA: lado('SICONFI', loteDaDca, NOME_DA_DCA),
          fonteB: {
            coluna: 'Portal da Transparência',
            lado: 'no Portal da Transparência',
            ...fonteDoLote(loteDaBetha, 'Portal da Transparência, consulta 57170'),
          },
          casos: gasto,
        }
      : null,
    total.length && loteDoSiops && loteDaDca
      ? {
          id: 'total',
          rotulo: 'Despesa total com saúde: SIOPS × SICONFI',
          explicacao:
            'A despesa total com saúde declarada ao SIOPS e a função 10 da DCA, as duas empenhadas. São conceitos diferentes, lado a lado, nunca somados.',
          fonteA: lado('SIOPS', loteDoSiops, NOME_DO_DEMONSTRATIVO),
          fonteB: lado('SICONFI', loteDaDca, NOME_DA_DCA),
          casos: total,
        }
      : null,
    mortalidade.length && loteDosObitos && loteDoIbge
      ? {
          id: 'mortalidade',
          rotulo: 'Mortalidade infantil: DATASUS × IBGE',
          explicacao:
            'A taxa feita com os óbitos de menores de 1 ano (SIM) e os nascidos vivos (SINASC) do DATASUS, e a que o IBGE publica. O IBGE republica o mesmo SIM e SINASC: é uma checagem da conta, não uma conferência entre fontes independentes.',
          fonteA: lado('DATASUS', loteDosObitos, 'DATASUS, SIM e SINASC'),
          fonteB: lado('IBGE', loteDoIbge, 'IBGE, indicador 30279'),
          casos: mortalidade,
        }
      : null,
  ];
  return { disponivel: true, faltando, grupos: grupos.filter(presente) };
}
