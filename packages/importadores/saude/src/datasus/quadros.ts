// O motor comum das consultas do TabNet do DATASUS: lê o formulário da base, pede um quadro por lugar (o tempo na
// linha, a categoria na coluna) e transforma cada célula num registro. Cada consulta só declara a base, os quadros e
// o indicador. Lugar entra só onde a base publica o agregado: nenhuma soma de municípios é feita aqui.
import type { RegistroBruto } from '@orleans-em-dados/importador-nucleo';
import { BRASIL, idExterno, ORLEANS, REGIAO_CARBONIFERA, SANTA_CATARINA, type LinhaDeValor } from '../linhas';
import { ehPreliminar, type CampoTabnet, type TabelaTabnet } from '../tabnet';
import type { ClienteDatasus } from './cliente';

const TODAS = 'TODAS_AS_CATEGORIAS__';
const TOTAL = 'Total';

export type Formulario = { arquivos: { valor: string; rotulo: string }[]; filtros: string[] };

/** Os arquivos (um por ano ou por mês) e os nomes dos filtros `S…` do formulário de uma base. */
export function lerFormulario(html: string): Formulario {
  const select = (nome: string) => {
    const inicio = html.indexOf(`NAME="${nome}"`);
    if (inicio < 0) return '';
    return html.slice(inicio, html.indexOf('</SELECT>', inicio));
  };
  const arquivos = [...select('Arquivos').matchAll(/<OPTION VALUE="([^"]+)"[^>]*>\s*([^<\n]+)/gi)].map(
    ([, valor, rotulo]) => ({
      valor: valor!,
      rotulo: rotulo!.trim(),
    }),
  );
  // O formulário real põe outros atributos antes do NAME.
  const filtros = [...html.matchAll(/<SELECT\b[^>]*?\sNAME="(S[^"]+)"/g)].map(([, nome]) => nome!);
  return { arquivos, filtros };
}

export const slug = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

type Escopo = 'estado' | 'brasil';

/** Os lugares das bases: Orleans e a região pelo filtro, SC sem filtro (a base é de SC) e o Brasil em outra base. */
export type LugarDoDatasus = {
  lugar: string;
  escopo: Escopo;
  filtro: readonly [campo: string, valor: string] | null;
  /** O rótulo do filtro na resposta e o começo que ele deve ter (`421170 ORLEANS`). */
  confere: { rotulo: string; prefixo: string } | null;
};

export const LUGARES_DO_DATASUS: LugarDoDatasus[] = [
  {
    lugar: ORLEANS,
    escopo: 'estado',
    filtro: ['SMunicípio', '176'],
    confere: { rotulo: 'Município', prefixo: '421170 ' },
  },
  {
    lugar: REGIAO_CARBONIFERA,
    escopo: 'estado',
    filtro: ['SRegião_de_Saúde_(CIR)', '15'],
    confere: { rotulo: 'Região de Saúde (CIR)', prefixo: '42015 ' },
  },
  { lugar: SANTA_CATARINA, escopo: 'estado', filtro: null, confere: null },
  { lugar: BRASIL, escopo: 'brasil', filtro: null, confere: null },
];

export type Quadro = {
  /** O campo `Coluna`; nulo é a contagem sozinha, sem categoria. */
  coluna: string | null;
  /** O prefixo do recorte (`parto` em `parto:cesario`). */
  chave: string;
};

export type DeclaracaoDoTabnet = {
  bases: Partial<Record<Escopo, string>>;
  linha: string;
  incremento: string;
  quadros: Quadro[];
  indicador: string;
  unidade: string;
  /** O primeiro ano pedido; os arquivos de antes ficam de fora. */
  primeiroAno: number;
  /** A base declara o dado preliminar nas notas: sem a nota, a coleta é recusada. */
  temPreliminar: boolean;
  lugares?: LugarDoDatasus[];
};

export function camposDoQuadro(
  formulario: Formulario,
  {
    linha,
    coluna,
    incremento,
    arquivos,
    filtro,
  }: {
    linha: string;
    coluna: string | null;
    incremento: string;
    arquivos: readonly string[];
    filtro: LugarDoDatasus['filtro'];
  },
): CampoTabnet[] {
  return [
    ['Linha', linha],
    ['Coluna', coluna ?? '--Não-Ativa--'],
    ['Incremento', incremento],
    ...arquivos.map((a): CampoTabnet => ['Arquivos', a]),
    ...formulario.filtros.map((f): CampoTabnet => [f, filtro && f === filtro[0] ? filtro[1] : TODAS]),
    ['zeradas', 'exibirlz'],
  ];
}

const anoDoArquivo = (rotulo: string) => (/^\d{4}$/.test(rotulo) ? Number(rotulo) : null);

/** Cada célula de um quadro vira um registro; a coluna Total vira o recorte vazio, uma vez por lugar e ano. */
function registrosDoQuadro(
  tabela: TabelaTabnet,
  declaracao: DeclaracaoDoTabnet,
  quadro: Quadro,
  lugar: string,
  anos: ReadonlySet<string>,
  comTotal: boolean,
): { registros: RegistroBruto[]; erros: string[] } {
  const erros: string[] = [];
  const registros: RegistroBruto[] = [];
  const categorias = tabela.cabecalho.slice(1);
  const temTotal = quadro.coluna !== null;
  if (temTotal && categorias.at(-1) !== TOTAL) {
    return { registros, erros: [`DATASUS: o quadro ${quadro.coluna} veio sem a coluna Total`] };
  }
  const partes = temTotal ? categorias.slice(0, -1) : [];
  for (const linha of tabela.linhas) {
    if (!anos.has(linha.rotulo)) continue;
    const periodo = linha.rotulo;
    const preliminar = declaracao.temPreliminar && ehPreliminar(tabela, Number(periodo));
    const registro = (recorte: string, valor: string | null) => ({
      id: idExterno(lugar, recorte, declaracao.indicador, periodo),
      lugar,
      recorte,
      indicador: declaracao.indicador,
      periodo,
      valor,
      unidade: declaracao.unidade,
      preliminar,
    });
    partes.forEach((categoria, i) =>
      registros.push(registro(`${quadro.chave}:${slug(categoria)}`, linha.valores[i] ?? null)),
    );
    if (comTotal) registros.push(registro('', linha.valores.at(-1) ?? null));
  }
  // A contagem sozinha: o ano pedido sem linha é sem dado, nulo, e não zero (o zero vem escrito com as zeradas).
  if (!temTotal && comTotal) {
    const lidos = new Set(tabela.linhas.map((l) => l.rotulo));
    for (const periodo of [...anos].filter((a) => !lidos.has(a))) {
      registros.push({
        id: idExterno(lugar, '', declaracao.indicador, periodo),
        lugar,
        recorte: '',
        indicador: declaracao.indicador,
        periodo,
        valor: null,
        unidade: declaracao.unidade,
        preliminar: declaracao.temPreliminar && ehPreliminar(tabela, Number(periodo)),
      });
    }
  }
  return { registros, erros };
}

/** Pede todos os quadros de todos os lugares de uma declaração; o lote traz a série inteira. */
export async function coletarDoTabnet(cliente: ClienteDatasus, declaracao: DeclaracaoDoTabnet) {
  const registros: RegistroBruto[] = [];
  const erros: string[] = [];
  const filtro: Record<string, unknown> = {};
  for (const [escopo, def] of Object.entries(declaracao.bases) as [Escopo, string][]) {
    const formulario = lerFormulario(await cliente.formulario(def));
    const arquivos = formulario.arquivos.filter((a) => (anoDoArquivo(a.rotulo) ?? 0) >= declaracao.primeiroAno);
    const anos = new Set(arquivos.map((a) => a.rotulo));
    filtro[def] = arquivos.map((a) => a.valor);
    for (const lugar of (declaracao.lugares ?? LUGARES_DO_DATASUS).filter((l) => l.escopo === escopo)) {
      for (const [i, quadro] of declaracao.quadros.entries()) {
        const campos = camposDoQuadro(formulario, {
          linha: declaracao.linha,
          coluna: quadro.coluna,
          incremento: declaracao.incremento,
          arquivos: arquivos.map((a) => a.valor),
          filtro: lugar.filtro,
        });
        const tabela = await cliente.consultar(def, campos);
        // A base sem o agregado do lugar responde sem linha: o lugar fica de fora.
        if (!tabela.linhas.some((l) => anos.has(l.rotulo))) continue;
        if (lugar.confere) {
          const valor = tabela.filtros[lugar.confere.rotulo];
          if (!valor?.startsWith(lugar.confere.prefixo)) {
            erros.push(`DATASUS: o filtro de ${lugar.lugar} trouxe ${JSON.stringify(valor ?? null)}`);
            continue;
          }
        }
        if (declaracao.temPreliminar && tabela.finaisAte === null) {
          erros.push(`DATASUS: ${def} sem a nota de dado final (${quadro.coluna ?? declaracao.incremento})`);
        }
        const lidos = registrosDoQuadro(tabela, declaracao, quadro, lugar.lugar, anos, i === 0);
        registros.push(...lidos.registros);
        erros.push(...lidos.erros);
      }
    }
  }
  return { filtro, registros, erros: [...new Set(erros)] };
}

export function normalizarDoTabnet(registro: RegistroBruto): LinhaDeValor {
  return {
    idExterno: registro.id,
    periodo: String(registro.periodo),
    indicador: String(registro.indicador),
    lugar: String(registro.lugar),
    recorte: String(registro.recorte),
    valor: (registro.valor as string | null) ?? null,
    texto: null,
    unidade: String(registro.unidade),
    preliminar: Boolean(registro.preliminar),
  };
}

/** As partes de cada quadro fecham com o total do lugar e do ano. Soma de contagens inteiras. */
export function validarQuadros(linhas: readonly LinhaDeValor[], quadros: readonly Quadro[]): string[] {
  const erros: string[] = [];
  const totais = linhas.filter((l) => l.recorte === '');
  for (const total of totais) {
    for (const { chave, coluna } of quadros) {
      if (coluna === null) continue;
      const partes = linhas.filter(
        (l) => l.lugar === total.lugar && l.periodo === total.periodo && l.recorte.startsWith(`${chave}:`),
      );
      const soma = partes.reduce((s, l) => s + BigInt(l.valor ?? '0'), 0n);
      if (soma !== BigInt(total.valor ?? '0')) {
        erros.push(`${total.lugar}, ${total.periodo}: as partes de ${chave} somam ${soma}; o total é ${total.valor}`);
      }
    }
  }
  return erros;
}
