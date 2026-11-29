import { describe, expect, it } from 'vitest';
import { decodificarEntidades, linhasDaTabela, textoLimpo } from '../src/html';

describe('linhasDaTabela', () => {
  it('cada <tr> vira a lista dos textos das células, sem tags, &nbsp; nem espaço sobrando', () => {
    const html = `<table>
      <TR><TH>RECEITA</TH><th>VALOR</th></TR>
      <tr><td class="x"><b>Cota-Parte&nbsp;FPM</b></td><td align=right> 1.234,56 </td></tr>
      <tr><td>Outras</td><td></td></tr>
    </table>`;

    expect(linhasDaTabela(html)).toEqual([
      ['RECEITA', 'VALOR'],
      ['Cota-Parte FPM', '1.234,56'],
      ['Outras', ''],
    ]);
  });

  it('linha sem célula fica de fora', () => {
    expect(linhasDaTabela('<table><tr></tr><tr><td>a</td></tr></table>')).toEqual([['a']]);
  });

  it('a célula que quebra a linha do texto vira um espaço', () => {
    expect(linhasDaTabela('<tr><td>TOTAL DAS<br/>\n   DESPESAS</td></tr>')).toEqual([['TOTAL DAS DESPESAS']]);
  });
});

describe('decodificarEntidades', () => {
  it.each([
    ['Exerc&iacute;cio', 'Exercício'],
    ['A&Ccedil;&Otilde;ES', 'AÇÕES'],
    ['n&ordm; 141', 'nº 141'],
    ['&#233;&#xE7;', 'éç'],
    ['a &amp; b &lt;c&gt;', 'a & b <c>'],
  ])('%s vira %s', (entrada, esperado) => {
    expect(decodificarEntidades(entrada)).toBe(esperado);
  });

  it('entidade desconhecida fica como veio', () => {
    expect(decodificarEntidades('&inexistente;')).toBe('&inexistente;');
  });
});

describe('textoLimpo', () => {
  it('tira as tags e decodifica', () => {
    expect(textoLimpo('<b>Sa&uacute;de</b>&nbsp;<i>(IV)</i>')).toBe('Saúde (IV)');
  });
});
