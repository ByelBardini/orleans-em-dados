// Página de resultado do TabNet no formato `prn` (colunas separadas por ";"), com números fictícios.
// O formato é o da resposta real: cabeçalho com entidades HTML, linha "Total", "&" antes do fim do <PRE>,
// filtros em <b>rótulo:</b> antes do bloco e, no DATASUS, as notas de dado preliminar e a legenda.

export type PaginaTabnet = {
  cabecalho: string[];
  linhas: (string | number)[][];
  total?: (string | number)[] | null;
  filtros?: Record<string, string>;
  notas?: string[];
  legendaDoTraco?: boolean;
};

const celula = (v: string | number) => (typeof v === 'number' ? String(v).replace('.', ',') : v);

export function paginaTabnet({
  cabecalho,
  linhas,
  total = null,
  filtros = { 'Munic&iacute;pio': '421170 ORLEANS' },
  notas = [],
  legendaDoTraco = false,
}: PaginaTabnet): string {
  const filtrosHtml = Object.entries(filtros)
    .map(([rotulo, valor]) => `<b>${rotulo}:</b> ${valor}<BR>`)
    .join('\n');
  const corpo = [
    cabecalho.map((c) => `"${c}"`).join(';'),
    ...linhas.map(([rotulo, ...valores]) => [`"${String(rotulo)}"`, ...valores.map(celula)].join(';')),
    ...(total ? [['"Total"', ...total.map(celula)].join(';')] : []),
    '&',
  ].join('\n');
  const notasHtml = notas.length ? ` <b>Notas</b>:\n <ol>\n${notas.map((n) => ` <li>${n}`).join('\n')}\n </ol>` : '';
  const legenda = legendaDoTraco
    ? `<P ALIGN=left>Legenda:</P>\n<TABLE BORDER=0>\n<TR><TD>-<TD> - Dado num&eacute;rico igual a 0 n&atilde;o resultante de arredondamento.\n</TABLE>`
    : '';
  return `<HTML><HEAD><META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=iso-8859-1"></HEAD><BODY>
<b>Nascim p/resid.m&atilde;e segundo Ano do nascimento</b><br>
${filtrosHtml}
<b>Per&iacute;odo:</b> 2023-2025<PRE>
${corpo}
</PRE>
<P>Fonte: Fict&iacute;cia</P>
${notasHtml}
${legenda}
</BODY></HTML>`;
}
