// GET /api/saude/dinheiro: o mínimo de 15% da LC 141, o gasto com saúde (função 10), de onde vem o dinheiro, os
// repasses do FNS e as ações do Fundo Municipal de Saúde. Reais nominais e só exercício encerrado. Dinheiro é
// `number`, somado no SQL ou em centavos. Falta de dado é nulo, nunca zero.
import { z } from 'zod';
import { camposDaAba, fonteDoBlocoSchema } from '../educacao';
import { nivelDoGastoSchema } from '../educacao/dinheiro';

const valor = z.number().nullable();

// O SIOPS é o principal; o Anexo 14 do SICONFI confere o aplicado e o percentual.
export const conferenciaDoIndiceSaudeSchema = z.enum(['conferido', 'diferenca', 'sem_siconfi', 'sem_siops']);

const indiceDoAnoSchema = z.strictObject({
  ano: z.number(),
  // Aplicado ÷ receita de impostos, como o SIOPS publica (truncado).
  percentual: valor,
  aplicado: valor,
  // O piso da LC 141: 15%.
  minimo: z.number(),
  // 15% da receita de impostos, em reais; o SIOPS só publica desde 2020.
  minimoExigido: valor,
  receitaImpostos: valor,
  siconfi: z.strictObject({ percentual: valor, valor }).nullable(),
  conferencia: conferenciaDoIndiceSaudeSchema,
});

const indiceSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  fonteComparada: fonteDoBlocoSchema.nullable(),
  anos: z.array(indiceDoAnoSchema),
});

const subfuncaoSchema = z.strictObject({ codigo: z.string(), nome: z.string(), liquidado: valor, percentual: valor });

const gastoDoAnoSchema = z.strictObject({
  ano: z.number(),
  empenhado: valor,
  liquidado: valor,
  pago: valor,
  // Função 10 × ações do Fundo Municipal de Saúde na Betha, nas três etapas.
  conferencia: nivelDoGastoSchema,
  divisor: z.strictObject({ ano: z.number(), populacao: z.number(), tipo: z.enum(['censo', 'estimativa']) }).nullable(),
  // Liquidado ÷ população do IBGE.
  porMorador: valor,
  // Liquidado em reais do ano-base de `inflacao`; nulo sem IPCA ou com o ano incompleto.
  corrigido: valor,
  // Função 10 ÷ (total − função 01, a Câmara), no liquidado.
  participacao: valor,
  // Subfunção ÷ função 10, no liquidado.
  subfuncoes: z.array(subfuncaoSchema),
});

const gastoSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anos: z.array(gastoDoAnoSchema),
  crescimentoReal: z.strictObject({ de: z.number(), ate: z.number(), percentual: z.number() }).nullable(),
});

// A despesa total com saúde do SIOPS se divide em recursos próprios (o aplicado) e o custeado com outros recursos
// (as não computadas); a receita de transferências para a saúde é outra conta, por origem, e não se soma à despesa.
const deOndeVemSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anos: z.array(
    z.strictObject({
      ano: z.number(),
      despesaTotal: valor,
      proprios: valor,
      outrosRecursos: valor,
      transferencias: z.strictObject({ total: valor, uniao: valor, estado: valor, outras: valor }),
    }),
  ),
});

const doisLugares = z.strictObject({ orleans: valor, santaCatarina: valor });

const indicadoresSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anos: z.array(
    z.strictObject({
      ano: z.number(),
      despesaPorHabitante: doisLugares,
      pessoalNaDespesa: doisLugares,
      transferenciasNaDespesa: doisLugares,
      transferenciasNaReceita: doisLugares,
      recursosProprios: doisLugares,
    }),
  ),
});

const medidasSchema = { bruto: valor, desconto: valor, liquido: valor };

const fnsSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anos: z.array(
    z.strictObject({
      ano: z.number(),
      blocos: z.array(
        z.strictObject({
          bloco: z.string(),
          ...medidasSchema,
          grupos: z.array(z.strictObject({ grupo: z.string(), ...medidasSchema })),
        }),
      ),
    }),
  ),
});

const acoesSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anos: z.array(
    z.strictObject({
      ano: z.number(),
      total: valor,
      // Só o total tem par: cada ação e cada natureza seguem fonte única.
      totalConferido: z.boolean(),
      acoes: z.array(z.strictObject({ nome: z.string(), liquidado: valor })),
      naturezas: z.array(
        z.strictObject({
          chave: z.enum(['pessoal', 'custeio', 'investimento', 'outras']),
          liquidado: valor,
          percentual: valor,
        }),
      ),
    }),
  ),
});

const inflacaoSchema = z.strictObject({
  fonte: fonteDoBlocoSchema,
  anoBase: z.number(),
  metodo: z.literal('ipca_medio'),
});

export const saudeDinheiroSchema = z.strictObject({
  ...camposDaAba,
  valores: z.literal('nominais'),
  inflacao: inflacaoSchema.nullable(),
  indice: indiceSchema.nullable(),
  gasto: gastoSchema.nullable(),
  deOndeVem: deOndeVemSchema.nullable(),
  indicadores: indicadoresSchema.nullable(),
  fns: fnsSchema.nullable(),
  acoes: acoesSchema.nullable(),
});

export type SaudeDinheiro = z.infer<typeof saudeDinheiroSchema>;
export type ConferenciaDoIndiceSaude = z.infer<typeof conferenciaDoIndiceSaudeSchema>;
