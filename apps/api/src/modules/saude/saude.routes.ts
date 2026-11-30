// As rotas do caderno de Saúde: uma entrada por aba, em `/api/saude/<aba>` e `.csv`. Sem coleta não é erro: sempre
// `200`, e a aba diz o que falta. `/api/saude`, sozinho, é o healthcheck (modules/servico).
import {
  saudeCuidadoSchema,
  saudeDinheiroSchema,
  saudeDiscrepanciasSchema,
  saudeResumoSchema,
} from '@orleans-em-dados/contracts';
import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';
import { responder, responderCsv } from '../../lib/borda';
import { cuidado, linhasDoCuidado } from './cuidado.service';
import { dinheiro, linhasDoDinheiro } from './dinheiro.service';
import { discrepanciasDaSaude } from './discrepancias.service';
import { linhasDoResumo, resumo } from './resumo.service';
import { csvDeSaude, type LinhaDoCsvDeSaude } from './saude.comum';

type Aba<T> = {
  nome: string;
  schema: z.ZodType<T>;
  carregar: () => Promise<T>;
  linhasDoCsv: (resposta: T) => LinhaDoCsvDeSaude[];
};

const aba =
  <T>({ nome, schema, carregar, linhasDoCsv }: Aba<T>) =>
  (app: FastifyInstance) => {
    app.get(`/api/saude/${nome}`, async (_request, reply) => responder(reply, schema, await carregar()));
    app.get(`/api/saude/${nome}.csv`, async (_request, reply) =>
      responderCsv(reply, `saude-${nome}.csv`, csvDeSaude(linhasDoCsv(await carregar()))),
    );
  };

const ABAS = [
  aba({ nome: 'dinheiro', schema: saudeDinheiroSchema, carregar: dinheiro, linhasDoCsv: linhasDoDinheiro }),
  aba({ nome: 'cuidado', schema: saudeCuidadoSchema, carregar: cuidado, linhasDoCsv: linhasDoCuidado }),
  aba({ nome: 'resumo', schema: saudeResumoSchema, carregar: resumo, linhasDoCsv: linhasDoResumo }),
];

export async function rotasDoCadernoDeSaude(app: FastifyInstance) {
  for (const registrar of ABAS) registrar(app);
  // Não é aba: fica em Discrepâncias, sem CSV.
  app.get('/api/saude/discrepancias', async (_request, reply) =>
    responder(reply, saudeDiscrepanciasSchema, await discrepanciasDaSaude()),
  );
}
