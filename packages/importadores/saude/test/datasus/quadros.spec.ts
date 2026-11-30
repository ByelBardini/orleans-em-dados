import { describe, expect, it } from 'vitest';
import { camposDoQuadro, lerFormulario, slug } from '../../src/datasus/quadros';

describe('lerFormulario', () => {
  // Regressão (28/11/2026): o formulário real põe `scrolling` e `class` antes do NAME, e nenhum filtro era achado.
  it('acha os filtros com atributos antes do NAME, como no formulário real', () => {
    const html = `<SELECT scrolling="auto" class="fundo_select_tabnet" NAME="SMunicípio" ID="S1" SIZE=10 MULTIPLE>
      <OPTION VALUE="TODAS_AS_CATEGORIAS__" SELECTED >Todas as categorias
    </SELECT>
    <SELECT NAME="Arquivos" ID="A" SIZE=4 MULTIPLE>
      <OPTION VALUE="nvsc25.dbf" SELECTED >2025
      <OPTION VALUE="nvsc24.dbf">2024
    </SELECT>`;

    expect(lerFormulario(html)).toEqual({
      filtros: ['SMunicípio'],
      arquivos: [
        { valor: 'nvsc25.dbf', rotulo: '2025' },
        { valor: 'nvsc24.dbf', rotulo: '2024' },
      ],
    });
  });

  it('formulário sem o select de arquivos não tem arquivo', () => {
    expect(lerFormulario('<HTML></HTML>')).toEqual({ filtros: [], arquivos: [] });
  });
});

describe('camposDoQuadro', () => {
  it('filtra só o lugar pedido e deixa os outros filtros em todas as categorias', () => {
    const campos = camposDoQuadro(
      { filtros: ['SMunicípio', 'SSexo'], arquivos: [] },
      { linha: 'Ano', coluna: null, incremento: 'Qtd', arquivos: ['a.dbf'], filtro: ['SMunicípio', '176'] },
    );

    expect(campos).toEqual([
      ['Linha', 'Ano'],
      ['Coluna', '--Não-Ativa--'],
      ['Incremento', 'Qtd'],
      ['Arquivos', 'a.dbf'],
      ['SMunicípio', '176'],
      ['SSexo', 'TODAS_AS_CATEGORIAS__'],
      ['zeradas', 'exibirlz'],
    ]);
  });
});

describe('slug', () => {
  it.each([
    ['Cesário', 'cesario'],
    ['7 ou mais consultas', '7_ou_mais_consultas'],
    ['1500 a 2499 g', '1500_a_2499_g'],
  ])('%s vira %s', (texto, esperado) => {
    expect(slug(texto)).toBe(esperado);
  });
});
