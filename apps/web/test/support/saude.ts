// Respostas do caderno de Saúde com valores escritos à mão, passando pelo schema da API.
import {
  saudeCuidadoSchema,
  saudeDinheiroSchema,
  saudeResumoSchema,
  type SaudeCuidado,
  type SaudeDinheiro,
  type SaudeResumo,
} from '@orleans-em-dados/contracts';

const FONTE_DO_SIOPS = { nome: 'SIOPS, Demonstrativo da LRF (LC 141), 6º bimestre', url: 'https://siops.exemplo/lrf' };
const FONTE_DO_RREO = { nome: 'SICONFI, RREO Anexo 14', url: 'https://siconfi.exemplo/rreo' };
const FONTE_DA_DCA = { nome: 'SICONFI, DCA Anexo I-E, função 10, valor liquidado', url: 'https://siconfi.exemplo/dca' };
const FONTE_DOS_INDICADORES = { nome: 'SIOPS, indicadores municipais', url: 'https://siops.exemplo/tabnet' };
const FONTE_DO_FNS = { nome: 'Fundo Nacional de Saúde, repasses fundo a fundo (caixa)', url: 'https://fns.exemplo' };
const FONTE_DAS_ACOES = { nome: 'Portal da Transparência, despesa por ação do FMS', url: 'https://betha.exemplo' };
const FONTE_DO_IPCA = { nome: 'IBGE, IPCA (tabela 1737), média do ano', url: 'https://ibge.exemplo/ipca' };

type AnoDoIndice = NonNullable<SaudeDinheiro['indice']>['anos'][number];

export const anoDoIndice = (ano: number, trocas: Partial<AnoDoIndice> = {}): AnoDoIndice => ({
  ano,
  percentual: 21,
  aplicado: 10500000,
  minimo: 15,
  minimoExigido: 7500000,
  receitaImpostos: 50000000,
  siconfi: { percentual: 21, valor: 10500000 },
  conferencia: 'conferido',
  ...trocas,
});

const subfuncoes = [
  { codigo: '10.301', nome: 'Atenção Básica', liquidado: 1452000, percentual: 60 },
  { codigo: '10.302', nome: 'Assistência Hospitalar e Ambulatorial', liquidado: 968000, percentual: 40 },
];

const anoDoGasto = (ano: number, liquidado: number, corrigido: number | null) => ({
  ano,
  empenhado: liquidado + 80000,
  liquidado,
  pago: liquidado - 20000,
  conferencia: 'conferido' as const,
  divisor: { ano, populacao: 24200, tipo: 'estimativa' as const },
  porMorador: Math.round((liquidado * 100) / 24200) / 100,
  corrigido,
  participacao: 25.5,
  subfuncoes,
});

const doisLugares = (orleans: number, santaCatarina: number) => ({ orleans, santaCatarina });

export const dinheiro = (trocas: Partial<SaudeDinheiro> = {}): SaudeDinheiro =>
  saudeDinheiroSchema.parse({
    disponivel: true,
    faltando: [],
    valores: 'nominais',
    inflacao: { fonte: FONTE_DO_IPCA, anoBase: 2025, metodo: 'ipca_medio' },
    indice: {
      fonte: FONTE_DO_SIOPS,
      fonteComparada: FONTE_DO_RREO,
      anos: [
        anoDoIndice(2018, {
          percentual: 24.05,
          aplicado: 10872329.51,
          minimoExigido: null,
          siconfi: null,
          conferencia: 'sem_siconfi',
        }),
        anoDoIndice(2024),
        anoDoIndice(2025, { percentual: 22.5, aplicado: 11250000, minimoExigido: 7500000 }),
      ],
    },
    gasto: {
      fonte: FONTE_DA_DCA,
      anos: [anoDoGasto(2024, 2200000, 2310000), anoDoGasto(2025, 2420000, 2420000)],
      crescimentoReal: { de: 2024, ate: 2025, percentual: 4.8 },
    },
    deOndeVem: {
      fonte: FONTE_DO_SIOPS,
      anos: [
        {
          ano: 2025,
          despesaTotal: 17500000,
          proprios: 10500000,
          outrosRecursos: 7000000,
          transferencias: { total: 8000000, uniao: 6000000, estado: 1900000, outras: 100000 },
        },
      ],
    },
    indicadores: {
      fonte: FONTE_DOS_INDICADORES,
      anos: [
        {
          ano: 2025,
          despesaPorHabitante: doisLugares(1500, 1600),
          pessoalNaDespesa: doisLugares(45, 46),
          transferenciasNaDespesa: doisLugares(40, 35),
          transferenciasNaReceita: doisLugares(15, 12),
          recursosProprios: doisLugares(21, 23),
        },
      ],
    },
    fns: {
      fonte: FONTE_DO_FNS,
      anos: [
        {
          ano: 2025,
          blocos: [
            {
              bloco: 'manutencao',
              bruto: 1500,
              desconto: 100,
              liquido: 1400,
              grupos: [
                { grupo: 'atencao_primaria', bruto: 1000, desconto: 0, liquido: 1000 },
                { grupo: 'mac', bruto: 500, desconto: 100, liquido: 400 },
              ],
            },
          ],
        },
      ],
    },
    acoes: {
      fonte: FONTE_DAS_ACOES,
      anos: [
        {
          ano: 2025,
          total: 2420000,
          totalConferido: true,
          acoes: [
            { nome: 'Manutenção da Secretaria de Saúde', liquidado: 1452000 },
            { nome: 'Manutenção do Bloco de Atenção Básica', liquidado: 968000 },
          ],
          naturezas: [
            { chave: 'pessoal', liquidado: 1452000, percentual: 60 },
            { chave: 'custeio', liquidado: 968000, percentual: 40 },
          ],
        },
      ],
    },
    ...trocas,
  });

export const dinheiroIndisponivel = (): SaudeDinheiro =>
  dinheiro({
    disponivel: false,
    faltando: ['siops_demonstrativo', 'siconfi_saude', 'siops_indicadores', 'fns_repasses', 'siconfi_funcoes'],
    inflacao: null,
    indice: null,
    gasto: null,
    deOndeVem: null,
    indicadores: null,
    fns: null,
    acoes: null,
  });

// A aba Cuidado: Orleans, a Região Carbonífera, SC e o Brasil, com valores escritos à mão.
const lugares = (
  orleans: number | null,
  regiao: number | null,
  santaCatarina: number | null,
  brasil: number | null,
) => ({
  orleans,
  regiao,
  santaCatarina,
  brasil,
});
const FONTE_DO_SINASC = { nome: 'DATASUS, SINASC, por residência da mãe', url: 'https://datasus.exemplo/sinasc' };
const FONTE_DO_SIM = { nome: 'DATASUS, SIM e SINASC, por residência', url: 'https://datasus.exemplo/sim' };

const anoDosNascimentos = (ano: number, preliminar = false) => ({
  ano,
  preliminar,
  nascidos: lugares(340, 5400, 94000, 2300000),
  consultas7: lugares(80, 82, 84, 75),
  cesareas: lugares(60, 58, 57, 56),
  maesAdolescentes: lugares(10, 11, 12, 13),
  baixoPeso: lugares(10, 9, 9, 8),
  deOrleans: { consultas7: 272, cesareas: 204, maesAdolescentes: 34, baixoPeso: 34 },
});

export const cuidado = (trocas: Partial<SaudeCuidado> = {}): SaudeCuidado =>
  saudeCuidadoSchema.parse({
    disponivel: true,
    faltando: [],
    nascimentos: { fonte: FONTE_DO_SINASC, anos: [anoDosNascimentos(2024), anoDosNascimentos(2025, true)] },
    mortalidade: {
      fonte: FONTE_DO_SIM,
      janela: { de: 2021, ate: 2025, obitos: 14, nascidos: 1580, taxa: 8.86, preliminar: true },
      janelaPorLugar: lugares(8.86, 8.53, 10.1, 12.4),
      anos: [
        { ano: 2021, obitos: 2, nascidos: 310, taxa: 6.45, preliminar: false },
        { ano: 2022, obitos: 4, nascidos: 320, taxa: 12.5, preliminar: false },
        { ano: 2023, obitos: 1, nascidos: 330, taxa: 3.03, preliminar: false },
        { ano: 2024, obitos: 5, nascidos: 340, taxa: 14.71, preliminar: false },
        { ano: 2025, obitos: 2, nascidos: 280, taxa: 7.14, preliminar: true },
      ],
      ibge: { ano: 2024, taxa: 14.71 },
      difereDoIbge: false,
    },
    aps: {
      fonte: { nome: 'Relatório da APS, Ministério da Saúde', url: 'https://aps.exemplo' },
      competencia: '2025-09',
      cobertura: lugares(125, null, 110, 98),
      capacidade: 30000,
      populacao: 24000,
      esf: 9,
      eap: 0,
      serie: [
        { competencia: '2024-12', cobertura: 120.5 },
        { competencia: '2025-09', cobertura: 125 },
      ],
    },
    leitos: {
      fonte: { nome: 'DATASUS, CNES', url: 'https://datasus.exemplo/cnes' },
      competencia: '2025-10',
      existentes: lugares(52, 900, 20000, null),
      sus: lugares(31, 600, 15000, null),
    },
    internacoes: {
      fonte: { nome: 'DATASUS, SIH, internações de residentes', url: 'https://datasus.exemplo/sih' },
      anos: [{ ano: 2025, internacoes: lugares(2420, 40000, 500000, null), porMilMoradores: 100, populacao: 24200 }],
    },
    plano: {
      fonte: { nome: 'ANS, beneficiários por município', url: 'https://ans.exemplo' },
      ano: 2026,
      assistenciaMedica: 4880,
      odontologico: 400,
      populacao: 24400,
      percentual: 20,
    },
    ...trocas,
  });

export const cuidadoIndisponivel = (): SaudeCuidado =>
  cuidado({
    disponivel: false,
    faltando: ['datasus_nascimentos'],
    nascimentos: null,
    mortalidade: null,
    aps: null,
    leitos: null,
    internacoes: null,
    plano: null,
  });

export const resumo = (trocas: Partial<SaudeResumo> = {}): SaudeResumo =>
  saudeResumoSchema.parse({
    disponivel: true,
    faltando: [],
    minimo: {
      ano: 2025,
      percentual: 22.5,
      minimo: 15,
      conferencia: 'conferido',
      serie: [
        { ano: 2024, percentual: 21.3, conferencia: 'diferenca' },
        { ano: 2025, percentual: 22.5, conferencia: 'conferido' },
      ],
    },
    gasto: {
      ano: 2025,
      liquidado: 2420000,
      porMorador: 100,
      conferencia: 'conferido',
      serie: [
        { ano: 2023, porMorador: 80 },
        { ano: 2024, porMorador: 90 },
        { ano: 2025, porMorador: 100 },
      ],
    },
    deOndeVem: { ano: 2025, despesaTotal: 17500000, proprios: 10500000, percentualProprio: 60 },
    preNatal: {
      ano: 2024,
      percentual: 80,
      consultas7: 272,
      nascidos: 340,
      lugares: { orleans: 80, regiao: 78.5, santaCatarina: 79, brasil: 70.2 },
    },
    mortalidade: {
      de: 2021,
      ate: 2025,
      taxa: 8.86,
      obitos: 14,
      nascidos: 1580,
      preliminar: true,
      lugares: { orleans: 8.86, regiao: 9.1, santaCatarina: 8.35, brasil: 11.54 },
    },
    aps: {
      competencia: '2025-09',
      cobertura: 125,
      esf: 9,
      lugares: { orleans: 125, regiao: null, santaCatarina: 110, brasil: 98 },
    },
    ...trocas,
  });
