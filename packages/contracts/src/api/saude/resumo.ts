// GET /api/saude/resumo: as perguntas principais do caderno, cada uma com o último ano que tem número. Sem SQL próprio:
// sai das abas Dinheiro e Cuidado. Cartão sem dado é nulo.
import { z } from 'zod';
import { camposDaAba } from '../educacao';
import { nivelDoGastoSchema } from '../educacao/dinheiro';
import { conferenciaDoIndiceSaudeSchema } from './dinheiro';

const valor = z.number().nullable();

export const saudeResumoSchema = z.strictObject({
  ...camposDaAba,
  minimo: z
    .strictObject({
      ano: z.number(),
      percentual: z.number(),
      minimo: z.number(),
      conferencia: conferenciaDoIndiceSaudeSchema,
    })
    .nullable(),
  gasto: z
    .strictObject({ ano: z.number(), liquidado: z.number(), porMorador: valor, conferencia: nivelDoGastoSchema })
    .nullable(),
  // A parte da despesa total com saúde paga com recursos próprios.
  deOndeVem: z
    .strictObject({ ano: z.number(), despesaTotal: z.number(), proprios: z.number(), percentualProprio: valor })
    .nullable(),
  preNatal: z.strictObject({ ano: z.number(), percentual: z.number(), consultas7: valor, nascidos: valor }).nullable(),
  mortalidade: z
    .strictObject({
      de: z.number(),
      ate: z.number(),
      taxa: z.number(),
      obitos: z.number(),
      nascidos: z.number(),
      preliminar: z.boolean(),
    })
    .nullable(),
  aps: z.strictObject({ competencia: z.string(), cobertura: z.number(), esf: valor }).nullable(),
});

export type SaudeResumo = z.infer<typeof saudeResumoSchema>;
