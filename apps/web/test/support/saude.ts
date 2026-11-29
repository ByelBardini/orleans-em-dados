// Respostas do caderno de Saúde com valores escritos à mão, passando pelo schema da API.
import { saudeDinheiroSchema, type SaudeDinheiro } from '@orleans-em-dados/contracts';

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
