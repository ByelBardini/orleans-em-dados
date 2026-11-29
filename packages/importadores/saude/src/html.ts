// Leitor de tabela HTML, sem dependência: o demonstrativo do SIOPS e a página do TabNet são HTML regular,
// gerado por PHP e por CGI, sem tabela dentro de célula.

// As entidades nomeadas do latin1 (HTML 4), de 160 a 255, na ordem do código.
const LATIN1 =
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute ' +
  'micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig ' +
  'Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash ' +
  'Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ' +
  'ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc ' +
  'uuml yacute thorn yuml';

const ENTIDADES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ...Object.fromEntries(LATIN1.split(' ').map((nome, i) => [nome, String.fromCharCode(160 + i)])),
};

export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (inteira, corpo: string) => {
    if (corpo[0] === '#') {
      const codigo = corpo[1] === 'x' || corpo[1] === 'X' ? parseInt(corpo.slice(2), 16) : parseInt(corpo.slice(1), 10);
      return String.fromCodePoint(codigo);
    }
    return ENTIDADES[corpo] ?? inteira;
  });
}

/** Fragmento de HTML → texto: sem tags, entidades decodificadas, espaço (e &nbsp;) colapsado. */
export function textoLimpo(fragmento: string): string {
  return decodificarEntidades(fragmento.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cada <tr> com célula vira a lista dos textos de suas <td>/<th>, na ordem. */
export function linhasDaTabela(html: string): string[][] {
  const linhas: string[][] = [];
  for (const [, tr] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const celulas = [...tr!.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)(?=<t[dh]\b|$)/gi)].map(([, c]) =>
      textoLimpo(c!.replace(/<\/t[dh]>[\s\S]*$/i, '')),
    );
    if (celulas.length) linhas.push(celulas);
  }
  return linhas;
}
