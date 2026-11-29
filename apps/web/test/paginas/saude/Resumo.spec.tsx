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

describe('Resumo da Saúde', () => {
  it('o cartão do mínimo diz o percentual, o ano e o selo do SICONFI, e leva ao Dinheiro', async () => {
    await abrir();

    const elemento = cartao(/cumpre o mínimo/i);
    expect(textoDe(elemento)).toContain('22,5% da receita de impostos em 2025');
    expect(within(elemento).getByRole('button', { name: /conferido com o SICONFI/ })).toBeInTheDocument();
    expect(within(elemento).getByRole('link', { name: /ver dinheiro/i })).toHaveAttribute('href', '/saude/dinheiro');
  });

  it('o último ano do índice só com o SIOPS leva o selo de fonte única', async () => {
    await abrir(resumo({ minimo: { ano: 2025, percentual: 22.5, minimo: 15, conferencia: 'sem_siconfi' } }));

    expect(within(cartao(/cumpre o mínimo/i)).getByRole('button', { name: /fonte única/ })).toBeInTheDocument();
  });

  it('cada número diz o ano no corpo', async () => {
    await abrir();

    expect(textoDe(cartao(/por morador/i))).toContain('em 2025');
    expect(textoDe(cartao(/pré-natal/i))).toContain('em 2024');
    expect(textoDe(cartao(/mortalidade infantil/i))).toContain('entre 2021 e 2025');
    expect(textoDe(cartao(/atenção primária/i))).toContain('em 09/2025');
  });

  it('a mortalidade preliminar traz o aviso escrito, e leva ao Cuidado', async () => {
    await abrir();

    const elemento = cartao(/mortalidade infantil/i);
    expect(textoDe(elemento)).toContain('dado preliminar');
    expect(within(elemento).getByRole('link', { name: /ver cuidado/i })).toHaveAttribute('href', '/saude/cuidado');
  });

  it('o cartão sem dado some', async () => {
    await abrir(resumo({ aps: null }));

    expect(screen.queryByRole('article', { name: /atenção primária/i })).toBeNull();
    expect(cartao(/pré-natal/i)).toBeInTheDocument();
  });

  it('nenhum texto usa palavra proibida', async () => {
    const container = await abrir();

    expect(container.textContent).not.toMatch(TEXTO_PROIBIDO);
  });
});
