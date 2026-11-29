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

const NASCIMENTOS = /nascimentos/i;
const MORTALIDADE = /mortalidade infantil/i;
const APS = /atenção primária/i;
const PLANO = /plano de saúde/i;

describe('Cuidado: estados', () => {
  it('com a rota fora do ar, diz que não foi possível carregar', async () => {
    new FetchFake().instalar();

    render(<Cuidado />);

    expect(await screen.findByText(/não foi possível carregar/i)).toBeInTheDocument();
  });

  it('sem nenhuma coleta, avisa e não mostra bloco nem CSV', async () => {
    new FetchFake().responder(CAMINHO, cuidadoIndisponivel()).instalar();

    render(<Cuidado />);

    expect(await screen.findByText(/ainda não foram coletados/i)).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('o bloco nulo some, e o resto segue', async () => {
    await abrir(cuidado({ leitos: null }));

    expect(screen.queryByRole('region', { name: /leitos/i })).toBeNull();
    expect(bloco(APS)).toBeInTheDocument();
  });

  it('nenhum texto da aba usa palavra proibida', async () => {
    const container = await abrir();

    expect(container.textContent).not.toMatch(TEXTO_PROIBIDO);
  });
});

describe('Cuidado: comparação dos lugares', () => {
  it('cada indicador traz Orleans, a Região de Saúde Carbonífera, SC e o Brasil', async () => {
    await abrir();

    const tabela = within(bloco(NASCIMENTOS)).getByRole('table', { name: /pré-natal/i });
    expect(
      within(tabela)
        .getAllByRole('columnheader')
        .map((c) => c.textContent),
    ).toEqual(['Lugar', '2024']);
    expect(
      within(tabela)
        .getAllByRole('rowheader')
        .map((c) => c.textContent),
    ).toEqual(['Orleans', 'Região de Saúde Carbonífera', 'Santa Catarina', 'Brasil']);
  });

  it('o lugar sem dado sai da linha, sem virar zero', async () => {
    await abrir();

    const tabela = within(bloco(APS)).getByRole('table');
    expect(
      within(tabela)
        .getAllByRole('rowheader')
        .map((c) => c.textContent),
    ).toEqual(['Orleans', 'Santa Catarina', 'Brasil']);
  });

  it('o percentual de Orleans vem com o número absoluto ao lado', async () => {
    await abrir();

    expect(textoDe(bloco(NASCIMENTOS))).toContain('272 de 340 nascidos');
  });
});

describe('Cuidado: mortalidade infantil', () => {
  it('abre na janela de 5 anos, com os óbitos e os nascidos ao lado', async () => {
    await abrir();

    expect(textoDe(bloco(MORTALIDADE))).toContain(
      'Entre 2021 e 2025, 14 óbitos de menores de 1 ano em 1.580 nascidos vivos: 8,86 por mil nascidos.',
    );
  });

  it('a janela com ano preliminar diz por escrito que pode mudar', async () => {
    await abrir();

    expect(textoDe(bloco(MORTALIDADE))).toContain('dado preliminar, pode mudar');
  });

  it('o alternador por ano mostra a série e avisa que um óbito muda a taxa', async () => {
    await abrir();
    const elemento = bloco(MORTALIDADE);

    await userEvent.click(within(elemento).getByRole('button', { name: 'Por ano' }));

    expect(textoDe(elemento)).toContain('14,71');
    expect(textoDe(elemento)).toContain('um óbito a mais ou a menos muda muito a taxa');
  });
});

describe('Cuidado: atenção primária e plano', () => {
  it('a cobertura acima de 100% vem com a nota de que é capacidade ÷ população', async () => {
    await abrir();

    expect(textoDe(bloco(APS))).toContain('passa de 100%');
  });

  it('o percentual com plano diz o divisor do IBGE', async () => {
    await abrir();

    expect(textoDe(bloco(PLANO))).toContain('4.880 de 24.400 moradores (IBGE)');
  });
});
