import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Resumo from '../../../src/paginas/saude/Resumo';
import { TEXTO_PROIBIDO } from '../../support/conferidos';
import { FetchFake } from '../../support/fetch-fake';
import { resumo } from '../../support/saude';

afterEach(() => vi.unstubAllGlobals());

const CAMINHO = '/api/saude/resumo';

const abrir = async (resposta = resumo()) => {
  new FetchFake().responder(CAMINHO, resposta).instalar();
  const { container } = render(<Resumo />);
  await screen.findByRole('heading', { name: /cumpre o mínimo/i });
  return container;
};

const cartao = (pergunta: RegExp) => screen.getByRole('article', { name: pergunta });
const textoDe = (elemento: HTMLElement) => (elemento.textContent ?? '').replace(/\s+/g, ' ');
const linhasDa = (tabela: HTMLElement) =>
  within(tabela)
    .getAllByRole('row')
    .slice(1)
    .map((linha) => [...linha.children].map((celula) => celula.textContent));
const minimoDe = (trocas: Partial<NonNullable<ReturnType<typeof resumo>['minimo']>>) => {
  const base = resumo().minimo!;
  return resumo({ minimo: { ...base, ...trocas } });
};

describe('Resumo da Saúde', () => {
  describe('a manchete do mínimo', () => {
    it('diz o percentual, o ano e o selo do SICONFI, e leva ao Dinheiro', async () => {
      await abrir();

      const elemento = cartao(/cumpre o mínimo/i);
      expect(textoDe(elemento)).toContain('22,5% da receita de impostos em 2025');
      expect(within(elemento).getByRole('button', { name: /conferido com o SICONFI/ })).toBeInTheDocument();
      expect(within(elemento).getByRole('link', { name: /ver dinheiro/i })).toHaveAttribute('href', '/saude/dinheiro');
    });

    it('acima do mínimo, responde "Sim."', async () => {
      await abrir();

      expect(within(cartao(/cumpre o mínimo/i)).getByText('Sim.')).toBeInTheDocument();
    });

    it('abaixo do mínimo, responde "Não."', async () => {
      await abrir(minimoDe({ percentual: 14.2 }));

      expect(within(cartao(/cumpre o mínimo/i)).getByText('Não.')).toBeInTheDocument();
    });

    it('o último ano só com o SIOPS leva o selo de fonte única', async () => {
      await abrir(minimoDe({ conferencia: 'sem_siconfi' }));

      expect(within(cartao(/cumpre o mínimo/i)).getByRole('button', { name: /fonte única/ })).toBeInTheDocument();
    });

    it('as colunas trazem todos os anos da série e a linha de 15%, na tabela para leitor de tela', async () => {
      await abrir();

      const tabela = within(cartao(/cumpre o mínimo/i)).getByRole('table', { name: /aplicado em saúde/i });
      expect(linhasDa(tabela)).toEqual([
        ['2024', '21,3%'],
        ['2025', '22,5%'],
        ['Mínimo da LC 141', '15,0%'],
      ]);
    });
  });

  describe('a lista das perguntas', () => {
    it('cada número diz o ano no corpo', async () => {
      await abrir();

      expect(textoDe(cartao(/por morador/i))).toContain('em 2025');
      expect(textoDe(cartao(/pré-natal/i))).toContain('em 2024');
      expect(textoDe(cartao(/mortalidade infantil/i))).toContain('entre 2021 e 2025');
      expect(textoDe(cartao(/atenção primária/i))).toContain('em 09/2025');
    });

    it('cada pergunta tem o próprio selo', async () => {
      await abrir();

      for (const pergunta of [
        /por morador/i,
        /de onde vem/i,
        /pré-natal/i,
        /mortalidade infantil/i,
        /atenção primária/i,
      ]) {
        expect(within(cartao(pergunta)).getByRole('button', { name: /conferido|fonte única/ })).toBeInTheDocument();
      }
      expect(
        within(cartao(/por morador/i)).getByRole('button', { name: /conferido com o Portal/ }),
      ).toBeInTheDocument();
    });

    it('o gasto por morador traz a série de cada ano, na tabela para leitor de tela', async () => {
      await abrir();

      const tabela = within(cartao(/por morador/i)).getByRole('table', { name: /por morador/i });
      expect(linhasDa(tabela)).toEqual([
        ['2023', 'R$ 80,00'],
        ['2024', 'R$ 90,00'],
        ['2025', 'R$ 100,00'],
      ]);
    });

    it('de onde vem o dinheiro escreve as duas partes da despesa', async () => {
      await abrir();

      const texto = textoDe(cartao(/de onde vem/i));
      expect(texto).toContain('Prefeitura 60,0%');
      expect(texto).toContain('SUS e outras fontes 40,0%');
    });

    it('o pré-natal e a mortalidade escrevem os quatro lugares', async () => {
      await abrir();

      expect(textoDe(cartao(/pré-natal/i))).toContain('Orleans 80,0% Região 78,5% SC 79,0% Brasil 70,2%');
      expect(textoDe(cartao(/mortalidade infantil/i))).toContain('Região 9,10 SC 8,35 Brasil 11,54');
    });

    it('na atenção primária, a região sem dado fica de fora, sem virar zero', async () => {
      await abrir();

      const texto = textoDe(cartao(/atenção primária/i));
      expect(texto).toContain('SC 110,0% Brasil 98,0%');
      expect(texto).not.toContain('Região');
    });

    it('a mortalidade preliminar traz o aviso escrito, e leva ao Cuidado', async () => {
      await abrir();

      const elemento = cartao(/mortalidade infantil/i);
      expect(textoDe(elemento)).toContain('dado preliminar');
      expect(within(elemento).getByRole('link', { name: /ver cuidado/i })).toHaveAttribute('href', '/saude/cuidado');
    });

    it('o cartão sem dado some, e o resto fica', async () => {
      await abrir(resumo({ aps: null }));

      expect(screen.queryByRole('article', { name: /atenção primária/i })).toBeNull();
      expect(cartao(/pré-natal/i)).toBeInTheDocument();
    });
  });

  it('sem coleta, a página diz que os dados ainda não foram coletados', async () => {
    new FetchFake()
      .responder(
        CAMINHO,
        resumo({
          disponivel: false,
          minimo: null,
          gasto: null,
          deOndeVem: null,
          preNatal: null,
          mortalidade: null,
          aps: null,
        }),
      )
      .instalar();
    render(<Resumo />);

    expect(await screen.findByText('Os dados da saúde ainda não foram coletados.')).toBeInTheDocument();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('erro da API vira aviso, sem número', async () => {
    new FetchFake().responder(CAMINHO, { erro: 'Falha ao ler a saúde' }, 500).instalar();
    render(<Resumo />);

    expect(await screen.findByText(/Falha ao ler a saúde/)).toBeInTheDocument();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('nenhum texto usa palavra proibida', async () => {
    const container = await abrir();

    expect(container.textContent).not.toMatch(TEXTO_PROIBIDO);
  });
});
