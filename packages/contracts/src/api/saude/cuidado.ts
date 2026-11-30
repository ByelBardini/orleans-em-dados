// GET /api/saude/cuidado: nascimentos, mortalidade infantil, atenção primária, leitos, internações e plano de saúde,
// com Orleans, a Região de Saúde Carbonífera, SC e o Brasil onde a própria fonte publica o agregado. Contagem e taxa;
// falta de dado é nulo, nunca zero, e o lugar sem dado sai nulo, sem virar zero na comparação.
import { z } from 'zod';
import { camposDaAba, fonteDoBlocoSchema } from '../educacao';

const valor = z.number().nullable();

export const valoresDosLugaresSchema = z.strictObject({
  orleans: valor,
  regiao: valor,
  santaCatarina: valor,
  brasil: valor,
});

// Os percentuais do pré-natal, do parto, da idade da mãe e do peso, e as contagens de Orleans ao lado.
const anoDosNascimentosSchema = z.strictObject({
  ano: z.number(),
  preliminar: z.boolean(),
  nascidos: valoresDosLugaresSchema,
  consultas7: valoresDosLugaresSchema,
  cesareas: valoresDosLugaresSchema,
  maesAdolescentes: valoresDosLugaresSchema,
  baixoPeso: valoresDosLugaresSchema,
  // As contagens de Orleans: o percentual sai com o número absoluto ao lado.
  deOrleans: z.strictObject({ consultas7: valor, cesareas: valor, maesAdolescentes: valor, baixoPeso: valor }),
});

const janelaSchema = z.strictObject({
  de: z.number(),
  ate: z.number(),
  obitos: z.number(),
  nascidos: z.number(),
  taxa: valor,
  preliminar: z.boolean(),
});

const mortalidadeSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  // Os 5 anos mais recentes: o número principal. Óbitos e nascidos somados, nunca a média das taxas.
  janela: janelaSchema.nullable(),
  // A taxa da mesma janela em cada lugar.
  janelaPorLugar: valoresDosLugaresSchema,
  anos: z.array(
    z.strictObject({ ano: z.number(), obitos: valor, nascidos: valor, taxa: valor, preliminar: z.boolean() }),
  ),
  // A taxa do IBGE (indicador 30279) do último ano da janela: checagem da conta, sem selo.
  ibge: z.strictObject({ ano: z.number(), taxa: z.number() }).nullable(),
  difereDoIbge: z.boolean().nullable(),
});

const apsSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  competencia: z.string(),
  // Capacidade das equipes ÷ população: passa de 100%.
  cobertura: valoresDosLugaresSchema,
  capacidade: valor,
  populacao: valor,
  esf: valor,
  eap: valor,
  serie: z.array(z.strictObject({ competencia: z.string(), cobertura: valor })),
});

const leitosSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  competencia: z.string(),
  existentes: valoresDosLugaresSchema,
  sus: valoresDosLugaresSchema,
});

const internacoesSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anos: z.array(
    z.strictObject({
      ano: z.number(),
      internacoes: valoresDosLugaresSchema,
      // Internações de residentes de Orleans por 1.000 moradores, com o divisor do IBGE.
      porMilMoradores: valor,
      populacao: valor,
    }),
  ),
});

const planoSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  ano: z.number(),
  assistenciaMedica: valor,
  odontologico: valor,
  // Beneficiários de assistência médica ÷ moradores do IBGE no ano; o divisor do arquivo da ANS vem zerado.
  populacao: valor,
  percentual: valor,
});

export const saudeCuidadoSchema = z.strictObject({
  ...camposDaAba,
  nascimentos: z.strictObject({ fonte: fonteDoBlocoSchema, anos: z.array(anoDosNascimentosSchema) }).nullable(),
  mortalidade: mortalidadeSchema.nullable(),
  aps: apsSchema.nullable(),
  leitos: leitosSchema.nullable(),
  internacoes: internacoesSchema.nullable(),
  plano: planoSchema.nullable(),
});

export type SaudeCuidado = z.infer<typeof saudeCuidadoSchema>;
export type ValoresDosLugares = z.infer<typeof valoresDosLugaresSchema>;
