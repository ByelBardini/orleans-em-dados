// Snapshots fictícios de cada consulta de saúde, escritos à mão com valores redondos, para o teste da conferência,
// da API e da tela conferirem o número sem precisar de conta. Nenhum dado real. As contas fecham como na fonte:
// aplicado ÷ base = percentual, subfunções = total, grupos do FNS = bloco.
import type { RegistroBruto, Snapshot } from '@orleans-em-dados/importador-nucleo';
import { ANO, ANO_DA_COLETA_IBGE, snapshot } from './snapshots';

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

// DATASUS: a série inteira num lote do ano da coleta. Valores fictícios e redondos; 2025 é preliminar.
export const ANOS_DO_DATASUS = [2020, 2021, 2022, 2023, 2024, 2025];
const PRELIMINAR_DESDE = 2025;

type ValorDoDatasus = { lugar: string; indicador: string; recorte?: string; periodo: number; valor: number | null };
const valorDoDatasus = ({ lugar, indicador, recorte = '', periodo, valor }: ValorDoDatasus): RegistroBruto => ({
  id: `${lugar}:${recorte}:${indicador}:${periodo}`,
  lugar,
  recorte,
  indicador,
  periodo: String(periodo),
  valor: valor === null ? null : String(valor),
  unidade: 'pessoas',
  preliminar: periodo >= PRELIMINAR_DESDE,
});

/** Nascidos de cada lugar por ano: o total e as partes de cada quadro, fechando no total. */
export const NASCIDOS: Record<string, number[]> = {
  '4211702': [300, 310, 320, 330, 340, 280],
  rs42015: [5000, 5100, 5200, 5300, 5400, 4800],
  '42': [90000, 91000, 92000, 93000, 94000, 85000],
  '1': [2500000, 2450000, 2400000, 2350000, 2300000, 2200000],
};

const partesDoAno = (total: number) => ({
  consultas: { nenhuma: total / 10, '7_ou_mais_consultas': (total * 8) / 10, ignorado: total / 10 },
  parto: { vaginal: (total * 4) / 10, cesario: (total * 6) / 10 },
  idade: { '15_a_19_anos': total / 10, '20_a_24_anos': (total * 9) / 10 },
  peso: { '1500_a_2499_g': total / 10, '3000_a_3999_g': (total * 9) / 10 },
});

export const datasusNascimentos = ({ nascidos = NASCIDOS } = {}): Snapshot =>
  snapshot(
    900701,
    Object.entries(nascidos).flatMap(([lugar, porAno]) =>
      porAno.flatMap((total, i) => {
        const periodo = ANOS_DO_DATASUS[i]!;
        return [
          valorDoDatasus({ lugar, indicador: 'nascidos_vivos', periodo, valor: total }),
          ...Object.entries(partesDoAno(total)).flatMap(([quadro, partes]) =>
            Object.entries(partes).map(([parte, valor]) =>
              valorDoDatasus({ lugar, indicador: 'nascidos_vivos', recorte: `${quadro}:${parte}`, periodo, valor }),
            ),
          ),
        ];
      }),
    ),
    { ano: ANO_DA_COLETA_IBGE },
  );

export const OBITOS: Record<string, (number | null)[]> = {
  '4211702': [3, 2, 4, 1, 5, 2],
  rs42015: [50, 48, 46, 44, 42, 40],
  '42': [800, 790, 780, 770, 760, 700],
  '1': [30000, 29000, 28000, 27000, 26000, 25000],
};

export const datasusObitosInfantis = ({ obitos = OBITOS } = {}): Snapshot =>
  snapshot(
    900702,
    Object.entries(obitos).flatMap(([lugar, porAno]) =>
      porAno.map((valor, i) =>
        valorDoDatasus({ lugar, indicador: 'obitos_infantis', periodo: ANOS_DO_DATASUS[i]!, valor }),
      ),
    ),
    { ano: ANO_DA_COLETA_IBGE },
  );

/** A mortalidade infantil do IBGE (pesquisa 39, indicador 30279) de Orleans: igual à conta do DATASUS. */
export const ibgeSaude = ({ taxas = { 2023: '3.03', 2024: '14.71' } as Record<number, string> } = {}): Snapshot =>
  snapshot(
    900109,
    Object.entries(taxas).map(([periodo, valor]) => ({
      id: `4211702:pesquisa-39:30279:${periodo}:Taxa de mortalidade infantil`,
      tabela: 'pesquisa-39',
      variavel: '30279',
      unidade: 'óbitos por mil nascidos vivos',
      periodo,
      categoria: 'Taxa de mortalidade infantil',
      localidade: '4211702',
      valor,
    })),
    { ano: ANO_DA_COLETA_IBGE },
  );

type Valor = {
  lugar: string;
  indicador: string;
  recorte?: string;
  periodo: string;
  valor: number | null;
  unidade: string;
};
const valorDaSaude = ({ lugar, indicador, recorte = '', periodo, valor, unidade }: Valor): RegistroBruto => ({
  id: `${lugar}:${recorte}:${indicador}:${periodo}`,
  lugar,
  recorte,
  indicador,
  periodo,
  valor: valor === null ? null : String(valor),
  unidade,
  preliminar: false,
});

/** A cobertura da APS: Orleans em duas competências, SC e o Brasil na mais recente. Passa de 100% de propósito. */
export const apsCobertura = (): Snapshot =>
  snapshot(
    900703,
    [
      ...[
        ['2024-12', 120.5, 8, 1],
        ['2025-09', 125, 9, 0],
      ].flatMap(([periodo, cobertura, esf, eap]) => [
        valorDaSaude({
          lugar: '4211702',
          indicador: 'aps_cobertura',
          periodo: String(periodo),
          valor: Number(cobertura),
          unidade: '%',
        }),
        valorDaSaude({
          lugar: '4211702',
          indicador: 'aps_capacidade',
          periodo: String(periodo),
          valor: 30000,
          unidade: 'pessoas',
        }),
        valorDaSaude({
          lugar: '4211702',
          indicador: 'aps_populacao',
          periodo: String(periodo),
          valor: 24000,
          unidade: 'pessoas',
        }),
        valorDaSaude({
          lugar: '4211702',
          indicador: 'aps_equipes',
          recorte: 'esf',
          periodo: String(periodo),
          valor: Number(esf),
          unidade: 'equipes',
        }),
        valorDaSaude({
          lugar: '4211702',
          indicador: 'aps_equipes',
          recorte: 'eap',
          periodo: String(periodo),
          valor: Number(eap),
          unidade: 'equipes',
        }),
      ]),
      valorDaSaude({ lugar: '42', indicador: 'aps_cobertura', periodo: '2025-09', valor: 110, unidade: '%' }),
      valorDaSaude({ lugar: '1', indicador: 'aps_cobertura', periodo: '2025-09', valor: 98, unidade: '%' }),
    ],
    { ano: ANO_DA_COLETA_IBGE },
  );

export const cnesLeitos = (): Snapshot =>
  snapshot(
    900705,
    [
      ['4211702', '2024-12', 50, 30],
      ['4211702', '2025-10', 52, 31],
      ['rs42015', '2025-10', 900, 600],
      ['42', '2025-10', 20000, 15000],
    ].flatMap(([lugar, periodo, existentes, sus]) => [
      valorDaSaude({
        lugar: String(lugar),
        indicador: 'leitos',
        recorte: 'existentes',
        periodo: String(periodo),
        valor: Number(existentes),
        unidade: 'leitos',
      }),
      valorDaSaude({
        lugar: String(lugar),
        indicador: 'leitos',
        recorte: 'sus',
        periodo: String(periodo),
        valor: Number(sus),
        unidade: 'leitos',
      }),
    ]),
    { ano: ANO_DA_COLETA_IBGE },
  );

export const sihInternacoes = (): Snapshot =>
  snapshot(
    900706,
    [
      ['4211702', '2024', 2400],
      ['4211702', '2025', 2420],
      ['rs42015', '2025', 40000],
      ['42', '2025', 500000],
    ].map(([lugar, periodo, valor]) =>
      valorDaSaude({
        lugar: String(lugar),
        indicador: 'internacoes',
        periodo: String(periodo),
        valor: Number(valor),
        unidade: 'internações',
      }),
    ),
    { ano: ANO_DA_COLETA_IBGE },
  );

export const ansBeneficiarios = (): Snapshot =>
  snapshot(
    900901,
    [
      valorDaSaude({
        lugar: '4211702',
        indicador: 'beneficiarios',
        recorte: 'assistencia_medica',
        periodo: '2026',
        valor: 4880,
        unidade: 'pessoas',
      }),
      valorDaSaude({
        lugar: '4211702',
        indicador: 'beneficiarios',
        recorte: 'odontologico',
        periodo: '2026',
        valor: 400,
        unidade: 'pessoas',
      }),
    ],
    { ano: ANO_DA_COLETA_IBGE },
  );

const porAno = (gerar: (opcoes: { ano: number }) => Snapshot) => () => ANOS_DA_SAUDE.map((ano) => gerar({ ano }));

export const SAUDE = {
  siconfi_saude: porAno(siconfiSaude),
  siops_demonstrativo: porAno(siopsDemonstrativo),
  siops_indicadores: porAno(siopsIndicadores),
  fns_repasses: porAno(fnsRepasses),
  datasus_nascimentos: () => [datasusNascimentos()],
  datasus_obitos_infantis: () => [datasusObitosInfantis()],
  ibge_saude: () => [ibgeSaude()],
  aps_cobertura: () => [apsCobertura()],
  cnes_leitos: () => [cnesLeitos()],
  sih_internacoes: () => [sihInternacoes()],
  ans_beneficiarios: () => [ansBeneficiarios()],
};

export type ChaveDeSaude = keyof typeof SAUDE;
/** Troca os lotes de uma consulta; `null` deixa a fonte sem coleta, ausente usa o padrão. */
export type CenarioDeSaude = Partial<Record<ChaveDeSaude, Snapshot[] | null>>;
