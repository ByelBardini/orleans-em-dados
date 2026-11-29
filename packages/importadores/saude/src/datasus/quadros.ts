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

export type Incremento = { campo: string; recorte: string };

export type DeclaracaoDoTabnet = {
  bases: Partial<Record<Escopo, string>>;
  linha: string;
  /** Um incremento é a contagem; uma lista vira um recorte por coluna (leitos existentes e SUS), sem total. */
  incremento: string | readonly Incremento[];
  quadros: Quadro[];
  indicador: string;
  unidade: string;
  /** O primeiro ano pedido; os arquivos de antes ficam de fora. */
  primeiroAno: number;
  /** A base declara o dado preliminar nas notas: sem a nota, a coleta é recusada. */
  temPreliminar: boolean;
  /**
   * `anual`: a linha é o ano (`2025`); `mensal`: a linha é a competência (`2025/Set` → `2025-09`), e a coleta pede
   * dezembro de cada ano e a competência mais recente. Padrão: anual.
   */
  tempo?: 'anual' | 'mensal';
  lugares?: LugarDoDatasus[];
};

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/** O rótulo do arquivo: `2025` (anual) ou `Set/2025` (mensal). */
function periodoDoArquivo(rotulo: string): { ano: number; mes: number | null } | null {
  if (/^\d{4}$/.test(rotulo)) return { ano: Number(rotulo), mes: null };
  const mensal = /^([A-Z][a-z]{2})\/(\d{4})$/.exec(rotulo);
  if (!mensal) return null;
  const mes = MESES.indexOf(mensal[1]!);
  return mes < 0 ? null : { ano: Number(mensal[2]), mes: mes + 1 };
}

/** O rótulo da linha (`2025`, `2025/Set`) → o período gravado (`2025`, `2025-09`). */
export function periodoDaLinha(rotulo: string): string | null {
  if (/^\d{4}$/.test(rotulo)) return rotulo;
  const mensal = /^(\d{4})\/([A-Z][a-z]{2})$/.exec(rotulo);
  if (!mensal) return null;
  const mes = MESES.indexOf(mensal[2]!);
  return mes < 0 ? null : `${mensal[1]}-${String(mes + 1).padStart(2, '0')}`;
}

/** Os arquivos pedidos e os períodos que se esperam nas linhas. */
export function arquivosDaDeclaracao(formulario: Formulario, declaracao: DeclaracaoDoTabnet) {
  const lidos = formulario.arquivos.flatMap((a) => {
    const periodo = periodoDoArquivo(a.rotulo);
    return periodo && periodo.ano >= declaracao.primeiroAno ? [{ ...a, ...periodo }] : [];
  });
  if (declaracao.tempo !== 'mensal') {
    // Arquivo mensal com a linha anual (o SIH): todos os meses entram, e o período é o ano.
    return { arquivos: lidos.map((a) => a.valor), periodos: new Set(lidos.map((a) => String(a.ano))) };
  }
  const indice = (a: { ano: number; mes: number | null }) => a.ano * 12 + (a.mes ?? 0);
  const recente = lidos.reduce<(typeof lidos)[number] | null>(
    (maior, a) => (a.mes !== null && (!maior || indice(a) > indice(maior)) ? a : maior),
    null,
  );
  const escolhidos = lidos.filter((a) => a.mes === 12 || a === recente);
  return {
    arquivos: escolhidos.map((a) => a.valor),
    periodos: new Set(escolhidos.map((a) => `${a.ano}-${String(a.mes).padStart(2, '0')}`)),
  };
}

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
    incremento: string | readonly Incremento[];
    arquivos: readonly string[];
    filtro: LugarDoDatasus['filtro'];
  },
): CampoTabnet[] {
  const incrementos = typeof incremento === 'string' ? [incremento] : incremento.map((i) => i.campo);
  return [
    ['Linha', linha],
    ['Coluna', coluna ?? '--Não-Ativa--'],
    ...incrementos.map((i): CampoTabnet => ['Incremento', i]),
    ...arquivos.map((a): CampoTabnet => ['Arquivos', a]),
    ...formulario.filtros.map((f): CampoTabnet => [f, filtro && f === filtro[0] ? filtro[1] : TODAS]),
    ['zeradas', 'exibirlz'],
  ];
}

/** Cada célula de um quadro vira um registro; a coluna Total vira o recorte vazio, uma vez por lugar e período. */
function registrosDoQuadro(
  tabela: TabelaTabnet,
  declaracao: DeclaracaoDoTabnet,
  quadro: Quadro,
  lugar: string,
  periodos: ReadonlySet<string>,
  comTotal: boolean,
): { registros: RegistroBruto[]; erros: string[] } {
  const registros: RegistroBruto[] = [];
  const categorias = tabela.cabecalho.slice(1);
  const temTotal = quadro.coluna !== null;
  if (temTotal && categorias.at(-1) !== TOTAL) {
    return { registros, erros: [`DATASUS: o quadro ${quadro.coluna} veio sem a coluna Total`] };
  }
  const porIncremento = typeof declaracao.incremento === 'string' ? null : declaracao.incremento;
  const preliminarDe = (periodo: string) =>
    declaracao.temPreliminar && ehPreliminar(tabela, Number(periodo.slice(0, 4)));
  const registro = (periodo: string, recorte: string, valor: string | null) => ({
    id: idExterno(lugar, recorte, declaracao.indicador, periodo),
    lugar,
    recorte,
    indicador: declaracao.indicador,
    periodo,
    valor,
    unidade: declaracao.unidade,
    preliminar: preliminarDe(periodo),
  });
  const lidos = new Set<string>();
  for (const linha of tabela.linhas) {
    const periodo = periodoDaLinha(linha.rotulo);
    if (periodo === null || !periodos.has(periodo)) continue;
    lidos.add(periodo);
    if (porIncremento) {
      porIncremento.forEach(({ recorte }, i) => registros.push(registro(periodo, recorte, linha.valores[i] ?? null)));
      continue;
    }
    if (temTotal) {
      categorias
        .slice(0, -1)
        .forEach((categoria, i) =>
          registros.push(registro(periodo, `${quadro.chave}:${slug(categoria)}`, linha.valores[i] ?? null)),
        );
    }
    if (comTotal) registros.push(registro(periodo, '', linha.valores.at(-1) ?? null));
  }
  // A contagem sozinha: o período pedido sem linha é sem dado, nulo, e não zero (o zero vem escrito com as zeradas).
  if (!temTotal && comTotal && !porIncremento) {
    for (const periodo of [...periodos].filter((p) => !lidos.has(p))) registros.push(registro(periodo, '', null));
  }
  return { registros, erros: [] };
}

/** Pede todos os quadros de todos os lugares de uma declaração; o lote traz a série inteira. */
export async function coletarDoTabnet(cliente: ClienteDatasus, declaracao: DeclaracaoDoTabnet) {
  const registros: RegistroBruto[] = [];
  const erros: string[] = [];
  const filtro: Record<string, unknown> = {};
  for (const [escopo, def] of Object.entries(declaracao.bases) as [Escopo, string][]) {
    const formulario = lerFormulario(await cliente.formulario(def));
    const { arquivos, periodos } = arquivosDaDeclaracao(formulario, declaracao);
    filtro[def] = arquivos;
    for (const lugar of (declaracao.lugares ?? LUGARES_DO_DATASUS).filter((l) => l.escopo === escopo)) {
      for (const [i, quadro] of declaracao.quadros.entries()) {
        const campos = camposDoQuadro(formulario, {
          linha: declaracao.linha,
          coluna: quadro.coluna,
          incremento: declaracao.incremento,
          arquivos,
          filtro: lugar.filtro,
        });
        const tabela = await cliente.consultar(def, campos);
        // A base sem o agregado do lugar responde sem linha: o lugar fica de fora.
        if (!tabela.linhas.some((l) => periodos.has(periodoDaLinha(l.rotulo) ?? ''))) continue;
        if (lugar.confere) {
          const valor = tabela.filtros[lugar.confere.rotulo];
          if (!valor?.startsWith(lugar.confere.prefixo)) {
            erros.push(`DATASUS: o filtro de ${lugar.lugar} trouxe ${JSON.stringify(valor ?? null)}`);
            continue;
          }
        }
        if (declaracao.temPreliminar && tabela.finaisAte === null) {
          const nome = typeof declaracao.incremento === 'string' ? declaracao.incremento : declaracao.indicador;
          erros.push(`DATASUS: ${def} sem a nota de dado final (${quadro.coluna ?? nome})`);
        }
        const lidos = registrosDoQuadro(tabela, declaracao, quadro, lugar.lugar, periodos, i === 0);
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
