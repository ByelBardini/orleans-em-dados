// GET /api/saude/discrepancias: onde as fontes da saúde registram valores diferentes, em todos os exercícios.
// Fora de /api/discrepancias?ano: não depende do filtro de ano nem entra na conta do ano. Nenhum campo diz a causa.
import { z } from 'zod';
import { camposDaAba } from '../educacao';

const ladoSchema = z.strictObject({ valor: z.number().nullable(), percentual: z.number().nullable() });

const fonteDoLadoSchema = z.strictObject({ coluna: z.string(), lado: z.string(), nome: z.string(), url: z.string() });

const casoSchema = z.strictObject({
  ano: z.number().int(),
  item: z.string(),
  a: ladoSchema,
  b: ladoSchema,
  // Em módulo: `maior` diz o lado. Sem valor de um lado, os dois são nulos e a nota diz por quê.
  diferenca: z.number().nullable(),
  maior: z.enum(['a', 'b']).nullable(),
  nota: z.string().nullable(),
});

export const grupoDaSaudeSchema = z.enum(['indices', 'gasto', 'total', 'mortalidade']);

const grupoSchema = z.strictObject({
  id: grupoDaSaudeSchema,
  rotulo: z.string(),
  explicacao: z.string(),
  fonteA: fonteDoLadoSchema,
  fonteB: fonteDoLadoSchema,
  casos: z.array(casoSchema).min(1),
});

export const saudeDiscrepanciasSchema = z.strictObject({ ...camposDaAba, grupos: z.array(grupoSchema) });

export type SaudeDiscrepancias = z.infer<typeof saudeDiscrepanciasSchema>;
