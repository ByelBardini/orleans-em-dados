// CNES (equipes e leitos, por competência) e SIH (internações de residentes, por ano de processamento). As bases são de
// SC: Orleans, a região e o estado. A lista de estabelecimentos do CNES não é pedida (há consultório de pessoa física).
import { tabelas } from '@orleans-em-dados/db';
import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import type { LinhaDeValor } from '../linhas';
import type { ClienteDatasus } from './cliente';
import {
  coletarDoTabnet,
  LUGARES_DO_DATASUS,
  normalizarDoTabnet,
  validarQuadros,
  type DeclaracaoDoTabnet,
} from './quadros';

const DO_ESTADO = LUGARES_DO_DATASUS.filter((l) => l.escopo === 'estado');
const DESDE = 2020;

export const EQUIPES: DeclaracaoDoTabnet = {
  bases: { estado: 'cnes/cnv/equipesc' },
  linha: 'Ano/mês_compet.',
  incremento: 'Quantidade',
  quadros: [{ coluna: 'Tipo_da_Equipe', chave: 'tipo' }],
  indicador: 'equipes',
  unidade: 'equipes',
  primeiroAno: DESDE,
  temPreliminar: false,
  tempo: 'mensal',
  lugares: DO_ESTADO,
};

export const LEITOS: DeclaracaoDoTabnet = {
  bases: { estado: 'cnes/cnv/leiintsc' },
  linha: 'Ano/mês_compet.',
  incremento: [
    { campo: 'Qtd_existente', recorte: 'existentes' },
    { campo: 'Qtd_SUS', recorte: 'sus' },
  ],
  quadros: [{ coluna: null, chave: '' }],
  indicador: 'leitos',
  unidade: 'leitos',
  primeiroAno: DESDE,
  temPreliminar: false,
  tempo: 'mensal',
  lugares: DO_ESTADO,
};

// Por residência (`nrsc`): a visão por local de internação é outra base e nunca se soma a esta.
export const INTERNACOES: DeclaracaoDoTabnet = {
  bases: { estado: 'sih/cnv/nrsc' },
  linha: 'Ano_processamento',
  incremento: 'Internações',
  quadros: [{ coluna: null, chave: '' }],
  indicador: 'internacoes',
  unidade: 'internações',
  primeiroAno: DESDE,
  temPreliminar: false,
  lugares: DO_ESTADO,
};

function consulta(
  id: number,
  chave: string,
  declaracao: DeclaracaoDoTabnet,
  cliente: ClienteDatasus,
  validar: (linhas: readonly LinhaDeValor[]) => string[],
): ConsultaImportada<LinhaDeValor> {
  return {
    id,
    chave,
    tabela: tabelas.saudeValores,
    async coletar() {
      const { filtro, registros, erros } = await coletarDoTabnet(cliente, declaracao);
      return { filtro, totalHits: registros.length, registros, erros };
    },
    normalizar: normalizarDoTabnet,
    validar: (_coleta, linhas) => ({ conferencia: [], erros: validar(linhas) }),
  };
}

/** Os leitos do SUS são parte dos existentes. */
function validarLeitos(linhas: readonly LinhaDeValor[]): string[] {
  return linhas.flatMap((sus) => {
    if (sus.recorte !== 'sus' || sus.valor === null) return [];
    const existentes = linhas.find(
      (l) => l.recorte === 'existentes' && l.lugar === sus.lugar && l.periodo === sus.periodo,
    );
    return existentes?.valor !== null && existentes && BigInt(sus.valor) > BigInt(existentes.valor)
      ? [`${sus.lugar}, ${sus.periodo}: ${sus.valor} leitos do SUS e ${existentes.valor} existentes`]
      : [];
  });
}

export const consultaDasEquipes = (cliente: ClienteDatasus) =>
  consulta(900704, 'cnes_equipes', EQUIPES, cliente, (linhas) => validarQuadros(linhas, EQUIPES.quadros));
export const consultaDosLeitos = (cliente: ClienteDatasus) =>
  consulta(900705, 'cnes_leitos', LEITOS, cliente, validarLeitos);
export const consultaDasInternacoes = (cliente: ClienteDatasus) =>
  consulta(900706, 'sih_internacoes', INTERNACOES, cliente, () => []);
