// Snapshots fictícios de cada consulta de saúde, escritos à mão com valores redondos, para o teste da conferência,
// da API e da tela conferirem o número sem precisar de conta. Nenhum dado real. As contas fecham como na fonte:
// aplicado ÷ base = percentual, subfunções = total, grupos do FNS = bloco.
import type { RegistroBruto, Snapshot } from '@orleans-em-dados/importador-nucleo';
import { ANO, snapshot } from './snapshots';

export const ANOS_DA_SAUDE = [ANO - 1, ANO];

const item = (
  ano: number,
  indicador: string,
  valor: string | null,
  recorte = '',
  percentual: string | null = null,
) => ({
  id: `${indicador}:${recorte}`,
  indicador,
  recorte,
  valor,
  percentual,
  exercicio: ano,
  layout: 'desde_2020',
});

export type IndiceFicticio = { valor: string; percentual: string };

/** O demonstrativo do SIOPS de um exercício, no layout desde 2020. */
export const siopsDemonstrativo = ({
  ano = ANO,
  indice = { valor: '10500000.00', percentual: '21.00' } as IndiceFicticio,
  base = '50000000.00',
} = {}): Snapshot =>
  snapshot(
    900601,
    [
      item(ano, 'receita_impostos', base),
      item(ano, 'asps', '9000000.00', 'atencao_basica'),
      item(ano, 'asps', '1000000.00', 'hospitalar'),
      item(ano, 'asps', '0.00', 'profilatico'),
      item(ano, 'asps', '250000.00', 'vigilancia_sanitaria'),
      item(ano, 'asps', '250000.00', 'vigilancia_epidemiologica'),
      item(ano, 'asps', '0.00', 'alimentacao'),
      item(ano, 'asps', '0.00', 'outras'),
      item(ano, 'asps', '10500000.00', 'total'),
      item(ano, 'indice_saude', indice.valor, '', indice.percentual),
      item(ano, 'minimo_exigido', '7500000.00'),
      item(ano, 'transferencias_sus', '8000000.00', 'total'),
      item(ano, 'transferencias_sus', '6000000.00', 'uniao'),
      item(ano, 'transferencias_sus', '1900000.00', 'estado'),
      item(ano, 'transferencias_sus', '100000.00', 'outros_municipios'),
      item(ano, 'despesas_nao_computadas', '7000000.00'),
      item(ano, 'despesa_total', '17500000.00'),
    ],
    { ano },
  );

/** A linha da saúde do RREO Anexo 14. */
export const siconfiSaude = ({
  ano = ANO,
  indice = { valor: '10500000.00', percentual: '21.00' } as IndiceFicticio,
} = {}): Snapshot =>
  snapshot(
    900203,
    [
      {
        id: 'AplicacaoTotalDasDespesasComAcoesEServicosPublicosDeSaude',
        exercicio: ano,
        periodo: 6,
        cod_ibge: 4211702,
        anexo: 'RREO-Anexo 14',
        cod_conta: 'AplicacaoTotalDasDespesasComAcoesEServicosPublicosDeSaude',
        conta: 'Despesas com Ações e Serviços Públicos de Saúde Executadas com Recursos de Impostos',
        colunas: {
          'Valor Apurado Até o Bimestre': indice.valor,
          '% Mínimo a Aplicar no Exercício': '15.00',
          '% Aplicado Até o Bimestre': indice.percentual,
        },
      },
    ],
    { ano },
  );

const indicadorDoSiops = (ano: number, lugar: string, indicador: string, valor: string | null, unidade = '%') => ({
  id: `${lugar}:${indicador}`,
  lugar,
  exercicio: ano,
  indicador,
  unidade,
  valor,
});

/** Os indicadores do TabNet do SIOPS: Orleans e Santa Catarina. */
export const siopsIndicadores = ({ ano = ANO, porHabitante = '1500.00' } = {}): Snapshot =>
  snapshot(
    900602,
    [
      indicadorDoSiops(ano, '4211702', 'despesa_por_habitante', porHabitante, 'reais'),
      indicadorDoSiops(ano, '4211702', 'pessoal_na_despesa', '45.00'),
      indicadorDoSiops(ano, '4211702', 'transferencias_na_despesa', '40.00'),
      indicadorDoSiops(ano, '4211702', 'transferencias_na_receita', '15.00'),
      indicadorDoSiops(ano, '4211702', 'recursos_proprios', '21.00'),
      indicadorDoSiops(ano, '42', 'despesa_por_habitante', '1600.00', 'reais'),
      indicadorDoSiops(ano, '42', 'pessoal_na_despesa', '46.00'),
      indicadorDoSiops(ano, '42', 'transferencias_na_despesa', '35.00'),
      indicadorDoSiops(ano, '42', 'transferencias_na_receita', '12.00'),
      indicadorDoSiops(ano, '42', 'recursos_proprios', '23.00'),
    ],
    { ano },
  );

const repasse = (ano: number, recorte: string, valor: number): RegistroBruto => ({
  id: recorte,
  exercicio: ano,
  recorte,
  valor,
});

const tresMedidas = (ano: number, base: string, bruto: number, desconto: number) => [
  repasse(ano, `${base}:bruto`, bruto),
  repasse(ano, `${base}:desconto`, desconto),
  repasse(ano, `${base}:liquido`, bruto - desconto),
];

/** Os repasses do FNS: manutenção com atenção primária e MAC. */
export const fnsRepasses = ({ ano = ANO } = {}): Snapshot =>
  snapshot(
    900801,
    [
      ...tresMedidas(ano, 'manutencao:total', 1500, 100),
      ...tresMedidas(ano, 'manutencao:atencao_primaria', 1000, 0),
      ...tresMedidas(ano, 'manutencao:mac', 500, 100),
    ],
    { ano },
  );

const porAno = (gerar: (opcoes: { ano: number }) => Snapshot) => () => ANOS_DA_SAUDE.map((ano) => gerar({ ano }));

export const SAUDE = {
  siconfi_saude: porAno(siconfiSaude),
  siops_demonstrativo: porAno(siopsDemonstrativo),
  siops_indicadores: porAno(siopsIndicadores),
  fns_repasses: porAno(fnsRepasses),
};

export type ChaveDeSaude = keyof typeof SAUDE;
/** Troca os lotes de uma consulta; `null` deixa a fonte sem coleta, ausente usa o padrão. */
export type CenarioDeSaude = Partial<Record<ChaveDeSaude, Snapshot[] | null>>;
