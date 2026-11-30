// SINASC: nascidos vivos por residência da mãe, por consultas de pré-natal, tipo de parto, idade da mãe e peso ao
// nascer. As bases de SC (`nvsc`) dão Orleans, a região e o estado; a de UF (`nvuf`), o Brasil.
import { tabelas } from '@orleans-em-dados/db';
import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import type { LinhaDeValor } from '../linhas';
import type { ClienteDatasus } from './cliente';
import { coletarDoTabnet, normalizarDoTabnet, validarQuadros, type DeclaracaoDoTabnet } from './quadros';

export const NASCIMENTOS: DeclaracaoDoTabnet = {
  bases: { estado: 'sinasc/cnv/nvsc', brasil: 'sinasc/cnv/nvuf' },
  linha: 'Ano_do_nascimento',
  incremento: 'Nascim_p/resid.mãe',
  quadros: [
    { coluna: 'Consult_pré-natal', chave: 'consultas' },
    { coluna: 'Tipo_de_parto', chave: 'parto' },
    { coluna: 'Idade_da_mãe', chave: 'idade' },
    { coluna: 'Peso_ao_nascer', chave: 'peso' },
  ],
  indicador: 'nascidos_vivos',
  unidade: 'pessoas',
  primeiroAno: 2013,
  temPreliminar: true,
};

export function consultaDosNascimentos(cliente: ClienteDatasus): ConsultaImportada<LinhaDeValor> {
  return {
    id: 900701,
    chave: 'datasus_nascimentos',
    tabela: tabelas.saudeValores,
    async coletar() {
      const { filtro, registros, erros } = await coletarDoTabnet(cliente, NASCIMENTOS);
      return { filtro, totalHits: registros.length, registros, erros };
    },
    normalizar: normalizarDoTabnet,
    validar: (_coleta, linhas) => ({ conferencia: [], erros: validarQuadros(linhas, NASCIMENTOS.quadros) }),
  };
}
