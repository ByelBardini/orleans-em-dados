import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Dinheiro from '../../../src/paginas/saude/Dinheiro';
import { TEXTO_PROIBIDO } from '../../support/conferidos';
import { FetchFake } from '../../support/fetch-fake';
import { anoDoIndice, dinheiro, dinheiroIndisponivel } from '../../support/saude';

afterEach(() => vi.unstubAllGlobals());

const CAMINHO = '/api/saude/dinheiro';

const abrir = async (resposta = dinheiro()) => {
  new FetchFake().responder(CAMINHO, resposta).instalar();
  const { container } = render(<Dinheiro />);
  await screen.findByRole('link', { name: /baixar csv/i });
  return container;
};

const bloco = (nome: RegExp) => screen.getByRole('region', { name: nome });
const textoDe = (elemento: HTMLElement) => (elemento.textContent ?? '').replace(/\s+/g, ' ');
const seloEm = (elemento: HTMLElement, nome: string | RegExp) =>
  within(elemento).queryByRole('button', { name: new RegExp(nome) });

const MINIMO = /o mínimo de 15%/i;
const GASTO = /quanto foi gasto/i;
const DE_ONDE = /de onde vem o dinheiro/i;
const COMPARADO = /comparado com santa catarina/i;
const FNS = /repasses do fundo nacional de saúde/i;
const ACOES = /em que o dinheiro foi gasto/i;

describe('Dinheiro da Saúde: estados', () => {
  it('enquanto carrega, diz que está carregando', () => {
    const fake = new FetchFake();
    fake.segurar = true;
    fake.responder(CAMINHO, dinheiro()).instalar();

    render(<Dinheiro />);

    expect(screen.getByText(/carregando/i)).toBeInTheDocument();
  });

  it('com a rota fora do ar, diz que não foi possível carregar', async () => {
    new FetchFake().instalar();

    render(<Dinheiro />);

    expect(await screen.findByText(/não foi possível carregar/i)).toBeInTheDocument();
  });

  it('sem nenhuma coleta, avisa e não mostra bloco nem CSV', async () => {
    new FetchFake().responder(CAMINHO, dinheiroIndisponivel()).instalar();

    render(<Dinheiro />);

    expect(await screen.findByText(/ainda não foram coletados/i)).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('link', { name: /baixar csv/i })).toBeNull();
  });

  it('o bloco sem coleta some, e o resto segue', async () => {
    await abrir(dinheiro({ fns: null }));

    expect(screen.queryByRole('region', { name: FNS })).toBeNull();
    expect(bloco(GASTO)).toBeInTheDocument();
  });

  it('o CSV da aba tem link', async () => {
    await abrir();

    expect(screen.getByRole('link', { name: /baixar csv/i })).toHaveAttribute('href', '/api/saude/dinheiro.csv');
  });

  it('nenhum texto da aba usa palavra proibida', async () => {
    const container = await abrir();

    expect(container.textContent).not.toMatch(TEXTO_PROIBIDO);
  });
});

describe('Dinheiro da Saúde: o mínimo de 15%', () => {
  it('desenha uma barra por ano, com a linha do mínimo', async () => {
    await abrir();

    const elemento = bloco(MINIMO);
    expect([...elemento.querySelectorAll('.bpa-coluna')].map((c) => c.getAttribute('data-ano'))).toEqual([
      '2018',
      '2024',
      '2025',
    ]);
    expect(textoDe(elemento)).toContain('Mínimo da LC 141');
  });

  it('o selo diz os anos conferidos com o SICONFI e deixa o resto em fonte única', async () => {
    await abrir();

    expect(seloEm(bloco(MINIMO), 'conferido com o SICONFI em 2024 e 2025')).toBeInTheDocument();
  });

  it('a frase é do último ano: quanto foi aplicado e quanto era o mínimo', async () => {
    await abrir();

    expect(textoDe(bloco(MINIMO))).toContain(
      'Em 2025, a Prefeitura aplicou R$ 11.250.000,00 em saúde, 22,5% da receita de impostos; o mínimo era R$ 7.500.000,00.',
    );
  });

  it('ano com SIOPS e SICONFI diferentes leva aviso com link para Discrepâncias', async () => {
    const resposta = dinheiro();
    resposta.indice!.anos[1] = anoDoIndice(2024, {
      conferencia: 'diferenca',
      siconfi: { percentual: 20.8, valor: 10400000 },
    });

    await abrir(resposta);

    const elemento = bloco(MINIMO);
    expect(textoDe(elemento)).toContain('SIOPS e SICONFI registram valores diferentes em 2024');
    expect(within(elemento).getByRole('link', { name: /ver em discrepâncias/i })).toHaveAttribute(
      'href',
      '/discrepancias',
    );
  });

  it('sem ano diferente, não há aviso', async () => {
    await abrir();

    expect(textoDe(bloco(MINIMO))).not.toContain('valores diferentes');
  });
});

describe('Dinheiro da Saúde: o gasto', () => {
  it('diz o gasto e o gasto por morador do último ano, com o selo do Portal da Transparência', async () => {
    await abrir();

    const elemento = bloco(GASTO);
    expect(textoDe(elemento)).toContain(
      'Em 2025, a Prefeitura gastou R$ 2.420.000,00 com saúde, R$ 100,00 por morador',
    );
    expect(seloEm(elemento, 'conferido com o Portal da Transparência em 2024 e 2025')).toBeInTheDocument();
  });

  it('mostra as subfunções do último ano, com o percentual da função', async () => {
    await abrir();

    const elemento = bloco(GASTO);
    expect(textoDe(elemento)).toContain('Atenção Básica');
    expect(textoDe(elemento)).toContain('60,0%');
  });

  it('o alternador troca os valores nominais pelos corrigidos pelo IPCA', async () => {
    await abrir();
    const elemento = bloco(GASTO);

    await userEvent.click(within(elemento).getByRole('button', { name: /corrigido/i }));

    expect(textoDe(elemento)).toContain('Em reais de 2025');
  });

  it('sem IPCA, não há alternador', async () => {
    await abrir(dinheiro({ inflacao: null }));

    expect(within(bloco(GASTO)).queryByRole('button', { name: /corrigido/i })).toBeNull();
  });
});

describe('Dinheiro da Saúde: de onde vem, comparação, FNS e ações', () => {
  it('de onde vem separa os recursos próprios dos outros recursos, em fonte única', async () => {
    await abrir();

    const elemento = bloco(DE_ONDE);
    expect(textoDe(elemento)).toContain('Recursos próprios');
    expect(textoDe(elemento)).toContain('R$ 10.500.000,00');
    expect(seloEm(elemento, 'fonte única')).toBeInTheDocument();
  });

  it('a comparação diz Orleans e Santa Catarina, por habitante', async () => {
    await abrir();

    const elemento = bloco(COMPARADO);
    expect(textoDe(elemento)).toContain('R$ 1.500,00');
    expect(textoDe(elemento)).toContain('R$ 1.600,00');
  });

  describe('comparado com Santa Catarina, em quatro séries', () => {
    const doisLugares = (orleans: number | null, santaCatarina: number | null) => ({ orleans, santaCatarina });
    const ano = (
      numero: number,
      [despesa, proprios, pessoal, transferencias]: [number, number, number, number],
      sc: [number | null, number, number, number],
    ) => ({
      ano: numero,
      despesaPorHabitante: doisLugares(despesa, sc[0]),
      recursosProprios: doisLugares(proprios, sc[1]),
      pessoalNaDespesa: doisLugares(pessoal, sc[2]),
      transferenciasNaDespesa: doisLugares(transferencias, sc[3]),
      transferenciasNaReceita: doisLugares(15, 12),
    });
    const comAnos = (...anos: ReturnType<typeof ano>[]) =>
      dinheiro({
        indicadores: { fonte: { nome: 'SIOPS, indicadores municipais', url: 'https://siops.exemplo' }, anos },
      });
    const DOIS_ANOS = comAnos(
      ano(2024, [1400, 22, 47, 38], [1550, 23, 46, 36]),
      ano(2025, [1500, 21, 45, 40], [1600, 23, 46, 35]),
    );
    const painel = (nome: RegExp) => within(bloco(COMPARADO)).getByRole('figure', { name: nome });
    const linhasDa = (tabela: HTMLElement) =>
      within(tabela)
        .getAllByRole('row')
        .slice(1)
        .map((linha) => [...linha.children].map((celula) => celula.textContent));

    it('um gráfico por indicador, com a tabela de todos os anos de Orleans e de SC', async () => {
      await abrir(DOIS_ANOS);

      expect(within(bloco(COMPARADO)).getAllByRole('figure')).toHaveLength(4);
      const tabela = within(painel(/^despesa com saúde por habitante/i)).getByRole('table');
      expect(linhasDa(tabela)).toEqual([
        ['2024', 'R$ 1.400,00', 'R$ 1.550,00'],
        ['2025', 'R$ 1.500,00', 'R$ 1.600,00'],
      ]);
    });

    it('a frase do último ano diz quanto Orleans fica acima ou abaixo de Santa Catarina', async () => {
      await abrir(DOIS_ANOS);

      expect(textoDe(painel(/^despesa/i))).toContain('Em 2025, R$ 100,00 abaixo de Santa Catarina.');
      expect(textoDe(painel(/^recursos próprios/i))).toContain('Em 2025, 2,0 pontos abaixo de Santa Catarina.');
      expect(textoDe(painel(/^pessoal/i))).toContain('Em 2025, 1,0 ponto abaixo de Santa Catarina.');
      expect(textoDe(painel(/^transferências/i))).toContain('Em 2025, 5,0 pontos acima de Santa Catarina.');
    });

    it('sem diferença, a frase diz igual', async () => {
      await abrir(comAnos(ano(2025, [1500, 23, 45, 40], [1600, 23, 46, 35])));

      expect(textoDe(painel(/^recursos próprios/i))).toContain('Em 2025, igual a Santa Catarina.');
    });

    it('o painel dos recursos próprios traz a linha do mínimo de 15%', async () => {
      await abrir(DOIS_ANOS);

      expect(within(painel(/^recursos próprios/i)).getByText('Mínimo da LC 141: 15,0%')).toBeInTheDocument();
    });

    it('com SC sem dado no último ano, a frase não compara', async () => {
      await abrir(
        comAnos(ano(2024, [1400, 22, 47, 38], [1550, 23, 46, 36]), ano(2025, [1500, 21, 45, 40], [null, 23, 46, 35])),
      );

      expect(textoDe(painel(/^despesa/i))).not.toContain('Santa Catarina.');
      expect(textoDe(painel(/^recursos próprios/i))).toContain('Em 2025, 2,0 pontos abaixo de Santa Catarina.');
    });
  });

  it('o FNS diz que é caixa e não se soma ao SIOPS', async () => {
    await abrir();

    expect(textoDe(bloco(FNS))).toContain('regime de caixa');
  });

  it('as ações mostram o total conferido e cada ação', async () => {
    await abrir();

    const elemento = bloco(ACOES);
    expect(textoDe(elemento)).toContain('Manutenção da Secretaria de Saúde');
    expect(textoDe(elemento)).toContain('O total confere com a função 10');
  });
});
