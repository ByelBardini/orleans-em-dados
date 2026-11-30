import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Cuidado from '../../../src/paginas/saude/Cuidado';
import { TEXTO_PROIBIDO } from '../../support/conferidos';
import { FetchFake } from '../../support/fetch-fake';
import { cuidado, cuidadoIndisponivel } from '../../support/saude';

afterEach(() => vi.unstubAllGlobals());

const CAMINHO = '/api/saude/cuidado';

const abrir = async (resposta = cuidado()) => {
  new FetchFake().responder(CAMINHO, resposta).instalar();
  const { container } = render(<Cuidado />);
  await screen.findByRole('link', { name: /baixar csv/i });
  return container;
};

const bloco = (nome: RegExp) => screen.getByRole('region', { name: nome });
const textoDe = (elemento: HTMLElement) => (elemento.textContent ?? '').replace(/\s+/g, ' ');
const linhasDa = (tabela: HTMLElement) =>
  within(tabela)
    .getAllByRole('row')
    .slice(1)
    .map((linha) => [...linha.children].map((celula) => celula.textContent));
const cabecalhosDa = (tabela: HTMLElement) =>
  within(tabela)
    .getAllByRole('columnheader')
    .map((c) => c.textContent);

const NASCIMENTOS = /^nascimentos/i;
const MORTALIDADE = /mortalidade infantil/i;
const APS = /atenção primária/i;
const LEITOS = /leitos/i;
const INTERNACOES = /internações/i;
const PLANO = /plano de saúde/i;
const ESTE_ANO = new Date().getFullYear();

const nascimentos = () => cuidado().nascimentos!;
const anoDosNascimentos = (indice: number) => nascimentos().anos[indice]!;

describe('Cuidado: estados', () => {
  it('com a rota fora do ar, diz que não foi possível carregar', async () => {
    new FetchFake().instalar();

    render(<Cuidado />);

    expect(await screen.findByText(/não foi possível carregar/i)).toBeInTheDocument();
  });

  it('sem nenhuma coleta, avisa e não mostra bloco, faixa nem CSV', async () => {
    new FetchFake().responder(CAMINHO, cuidadoIndisponivel()).instalar();

    render(<Cuidado />);

    expect(await screen.findByText(/ainda não foram coletados/i)).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('navigation', { name: /números do cuidado/i })).toBeNull();
  });

  it('o bloco nulo some, e o resto segue', async () => {
    await abrir(cuidado({ leitos: null }));

    expect(screen.queryByRole('region', { name: LEITOS })).toBeNull();
    expect(bloco(APS)).toBeInTheDocument();
  });

  it('nenhum texto da aba usa palavra proibida', async () => {
    const container = await abrir();

    expect(container.textContent).not.toMatch(TEXTO_PROIBIDO);
  });
});

describe('Cuidado: a faixa de números', () => {
  const faixa = () => screen.getByRole('navigation', { name: /números do cuidado/i });

  it('tem um número por bloco, cada um levando à seção dele', async () => {
    await abrir();

    const destinos = within(faixa())
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'));
    expect(destinos).toEqual([
      '#nascimentos',
      '#nascimentos',
      '#mortalidade',
      '#atencao-primaria',
      '#leitos',
      '#internacoes',
      '#plano',
    ]);
    for (const id of ['nascimentos', 'mortalidade', 'atencao-primaria', 'leitos', 'internacoes', 'plano']) {
      expect(document.getElementById(id)).toHaveAttribute('aria-labelledby');
    }
  });

  it('cada número diz o ano', async () => {
    await abrir();

    const texto = textoDe(faixa());
    expect(texto).toContain('Nascidos · 2024');
    expect(texto).toContain('Mortalidade · 2021 a 2025');
    expect(texto).toContain('Atenção primária · 09/2025');
    expect(texto).toContain('Plano de saúde · 2026');
  });

  it('o bloco nulo tira o número dele da faixa', async () => {
    await abrir(cuidado({ leitos: null }));

    expect(within(faixa()).queryByRole('link', { name: /leitos/i })).toBeNull();
  });
});

describe('Cuidado: nascimentos', () => {
  it('o número e a frase são do último ano final, nunca do preliminar', async () => {
    await abrir();

    expect(textoDe(bloco(NASCIMENTOS))).toContain('Em 2024, nasceram 340 crianças de mães que moram em Orleans.');
  });

  it('as colunas de nascidos por ano marcam o ano preliminar, na tabela', async () => {
    await abrir();

    const tabela = within(bloco(NASCIMENTOS)).getByRole('table', { name: /nascidos por ano/i });
    expect(linhasDa(tabela)).toEqual([
      ['2024', '340'],
      ['2025 (preliminar)', '340'],
    ]);
  });

  it('um gráfico por indicador, com os quatro lugares e o ano preliminar marcado', async () => {
    await abrir();

    expect(within(bloco(NASCIMENTOS)).getAllByRole('figure')).toHaveLength(4);
    const tabela = within(bloco(NASCIMENTOS)).getByRole('table', { name: /pré-natal/i });
    expect(cabecalhosDa(tabela)).toEqual(['Ano', 'Orleans', 'Região de Saúde Carbonífera', 'Santa Catarina', 'Brasil']);
    expect(linhasDa(tabela).map((l) => l[0])).toEqual(['2024', '2025 (preliminar)']);
  });

  it('o percentual de Orleans vem com o número absoluto do último ano final', async () => {
    await abrir();

    expect(textoDe(within(bloco(NASCIMENTOS)).getByRole('figure', { name: /pré-natal/i }))).toContain(
      '80,0% · 272 de 340 nascidos em 2024',
    );
  });

  it('o ano preliminar tem o aviso escrito', async () => {
    await abrir();

    expect(textoDe(bloco(NASCIMENTOS))).toContain('dado preliminar, pode mudar');
  });

  it('o lugar sem nenhum valor fica fora do gráfico e da tabela', async () => {
    const semBrasil = (indice: number) => ({
      ...anoDosNascimentos(indice),
      consultas7: { ...anoDosNascimentos(indice).consultas7, brasil: null },
    });
    await abrir(cuidado({ nascimentos: { ...nascimentos(), anos: [semBrasil(0), semBrasil(1)] } }));

    const tabela = within(bloco(NASCIMENTOS)).getByRole('table', { name: /pré-natal/i });
    expect(cabecalhosDa(tabela)).not.toContain('Brasil');
  });

  it('sem ano com dado final, o bloco some', async () => {
    await abrir(cuidado({ nascimentos: { ...nascimentos(), anos: [anoDosNascimentos(1)] } }));

    expect(screen.queryByRole('region', { name: NASCIMENTOS })).toBeNull();
  });
});

describe('Cuidado: mortalidade infantil', () => {
  it('abre na janela de 5 anos, com os óbitos e os nascidos ao lado', async () => {
    await abrir();

    expect(textoDe(bloco(MORTALIDADE))).toContain(
      'Entre 2021 e 2025, 14 óbitos de menores de 1 ano em 1.580 nascidos vivos: 8,86 por mil nascidos.',
    );
  });

  it('na janela, cada lugar tem a barra e a taxa escrita', async () => {
    await abrir();

    const texto = textoDe(bloco(MORTALIDADE));
    expect(texto).toContain('Região de Saúde Carbonífera 8,53');
    expect(texto).toContain('Brasil 12,40');
  });

  it('a janela com ano preliminar diz por escrito que pode mudar', async () => {
    await abrir();

    expect(textoDe(bloco(MORTALIDADE))).toContain('dado preliminar, pode mudar');
  });

  it('por ano, as colunas são os óbitos, a taxa de cada ano fica escrita, e um óbito muda a taxa', async () => {
    await abrir();
    const elemento = bloco(MORTALIDADE);

    await userEvent.click(within(elemento).getByRole('button', { name: 'Por ano' }));

    expect(linhasDa(within(elemento).getByRole('table', { name: /óbitos/i }))[3]).toEqual(['2024', '5']);
    expect(textoDe(elemento)).toContain('2024: 14,71');
    expect(textoDe(elemento)).toContain('um óbito a mais ou a menos muda muito a taxa');
  });

  it('o IBGE fica na nota, como checagem', async () => {
    await abrir();

    expect(textoDe(bloco(MORTALIDADE))).toContain('O IBGE publica a mesma taxa');
  });
});

describe('Cuidado: atenção primária', () => {
  it('escreve a capacidade das equipes e os moradores, e diz que passa de 100%', async () => {
    await abrir();

    const texto = textoDe(bloco(APS));
    expect(texto).toContain(
      '9 equipes de saúde da família têm capacidade para 30.000 pessoas. Orleans tem 24.000 moradores.',
    );
    expect(texto).toContain('passa de 100%');
  });

  it('a cobertura dos lugares deixa de fora a região, que a fonte não publica', async () => {
    await abrir();

    const texto = textoDe(bloco(APS));
    expect(texto).toContain('Santa Catarina 110,0%');
    expect(texto).not.toContain('Região');
  });

  it('a série tem um ponto por ano, e diz o mês do ano em curso', async () => {
    await abrir();

    const tabela = within(bloco(APS)).getByRole('table', { name: /cobertura da atenção primária em orleans/i });
    expect(linhasDa(tabela)).toEqual([
      ['2024', '120,5%'],
      ['2025', '125,0%'],
    ]);
    expect(textoDe(bloco(APS))).toContain('2025: até 09/2025');
  });
});

describe('Cuidado: leitos e internações', () => {
  it('a parte do SUS por lugar sai das contagens, sem o Brasil', async () => {
    await abrir();

    const texto = textoDe(bloco(LEITOS));
    expect(texto).toContain('Orleans 31 de 52 (59,6%)');
    expect(texto).toContain('Santa Catarina 15.000 de 20.000 (75,0%)');
    expect(texto).not.toContain('Brasil');
  });

  it('as internações por mil moradores marcam o ano em curso, e a frase é do último ano fechado', async () => {
    await abrir(
      cuidado({
        internacoes: {
          ...cuidado().internacoes!,
          anos: [
            {
              ano: ESTE_ANO - 1,
              internacoes: { orleans: 2420, regiao: 40000, santaCatarina: 500000, brasil: null },
              porMilMoradores: 100,
              populacao: 24200,
            },
            {
              ano: ESTE_ANO,
              internacoes: { orleans: 1210, regiao: 20000, santaCatarina: 250000, brasil: null },
              porMilMoradores: 50,
              populacao: 24200,
            },
          ],
        },
      }),
    );

    const elemento = bloco(INTERNACOES);
    expect(linhasDa(within(elemento).getByRole('table', { name: /por mil moradores/i }))).toEqual([
      [String(ESTE_ANO - 1), '100,0'],
      [`${ESTE_ANO} (ano em curso)`, '50,0'],
    ]);
    expect(textoDe(elemento)).toContain(`Em ${ESTE_ANO - 1}, 2.420 internações de moradores de Orleans`);
  });
});

describe('Cuidado: plano de saúde', () => {
  it('o percentual com plano diz o divisor do IBGE e o odontológico', async () => {
    await abrir();

    const texto = textoDe(bloco(PLANO));
    expect(texto).toContain('4.880 de 24.400 moradores (IBGE)');
    expect(texto).toContain('400 tinham plano só odontológico');
  });
});
