import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import Discrepancias from '../../src/paginas/Discrepancias';
import {
  contaNaTela,
  despesas,
  despesasForaDaFonte,
  despesasParciais,
  empenhosForaDaFonte,
  PROPS,
  receitas,
  receitasParciais,
  resumoDeEmpenhos,
  TEXTO_PROIBIDO,
} from '../support/conferidos';
import {
  caso,
  casoDeEmpenho,
  discrepancias,
  discrepanciasParciais,
  FORA_DO_ACUMULADO,
  grupo,
  SEM_EXECUCAO,
  semConferencia,
  TODOS_OS_GRUPOS,
} from '../support/discrepancias';
import { discrepanciasDeEducacao } from '../support/educacao';
import { FetchFake } from '../support/fetch-fake';
import { conferenciaGravada } from '../support/respostas';

const NBSP = ' ';
const reais = (valor: string) => `R$${NBSP}${valor}`;

const FRASE_PERMITIDA =
  'Diferença entre fontes pode decorrer de critério, abrangência ou atualização, e não indica, por si só, erro nem irregularidade.';

const ENTIDADES = [
  { codigo: '319', nome: 'Fundo Municipal de Saúde', sigla: 'FMS' },
  { codigo: '2473', nome: 'SAMAE', sigla: 'SAMAE' },
];

// Casados 1.000,00 + só na Betha 20.300,00 = 21.300,00, o totalizador da 57140. Só no TCE-SC: 500,00.
const empenhos = (campos: Parameters<typeof resumoDeEmpenhos>[0] = {}) => {
  const resumo = resumoDeEmpenhos(campos);
  return {
    ...resumo,
    meta: {
      ...resumo.meta,
      conferencia: [
        { campo: 'valorEmpenho', titulo: 'Valor do empenho', fonte: 21300, calculado: 21300, diferenca: 0 },
      ],
    },
  };
};

type Respostas = {
  secao?: unknown;
  receita?: unknown;
  despesa?: unknown;
  empenho?: unknown;
  conferencia?: unknown;
  educacao?: unknown;
  saude?: unknown;
  entidade?: string;
};

function instalar({
  secao = discrepancias(),
  receita = receitas(),
  despesa = despesas(),
  empenho = empenhos(),
  conferencia = conferenciaGravada(),
  educacao = { disponivel: false, faltando: ['siope_anexo8'], grupos: [] },
  saude = { disponivel: false, faltando: ['siops_demonstrativo'], grupos: [] },
  entidade = '',
}: Respostas = {}) {
  return new FetchFake()
    .responder('/api/discrepancias?ano=2025', secao)
    .responder(`/api/receitas?ano=2025&entidade=${entidade}`, receita)
    .responder(`/api/despesas/resumo?ano=2025&entidade=${entidade}`, despesa)
    .responder(`/api/despesas/empenhos/resumo?ano=2025&entidade=${entidade}`, empenho)
    .responder('/api/conferencias?ano=2025', conferencia)
    .responder('/api/educacao/discrepancias', educacao)
    .responder('/api/saude/discrepancias', saude)
    .instalar();
}

const abrir = async (respostas: Respostas = {}) => {
  const fake = instalar(respostas);
  const entidade = respostas.entidade ?? '';
  const { container } = render(
    <Discrepancias {...PROPS} entidade={entidade} filtros={{ ...PROPS.filtros, entidades: ENTIDADES, entidade }} />,
  );
  await screen.findByRole('heading', { level: 1 });
  return { container, fake };
};

const grupoNaTela = (rotulo: string) => screen.getByRole('region', { name: rotulo });
const linhaDo = (rotulo: string) => within(grupoNaTela(rotulo)).getAllByRole('row')[1] as HTMLElement;

afterEach(() => vi.unstubAllGlobals());

describe('Discrepancias: os grupos', () => {
  it.each(TODOS_OS_GRUPOS.map((g) => [g.rotulo, g.total] as const))(
    'o grupo "%s" aparece separado, com o total da resposta',
    async (rotulo, total) => {
      await abrir();

      const esperado = reais(total.toLocaleString('pt-BR', { minimumFractionDigits: 2 }));
      expect(within(grupoNaTela(rotulo)).getByTestId('total-do-grupo')).toHaveTextContent(esperado);
    },
  );

  it('o total do grupo é o da resposta, e não uma soma feita na tela', async () => {
    await abrir({
      secao: discrepancias({ grupos: [{ ...FORA_DO_ACUMULADO, total: 777.77 }] }),
    });

    expect(within(grupoNaTela('Lançamento fora do acumulado')).getByTestId('total-do-grupo')).toHaveTextContent(
      reais('777,77'),
    );
  });

  it('o grupo traz a explicação da resposta', async () => {
    await abrir();

    expect(within(grupoNaTela('Só no TCE-SC')).getByText('Explicação de Só no TCE-SC (exemplo).')).toBeInTheDocument();
  });

  it('as áreas ficam separadas: receita, despesa e empenhos têm títulos próprios', async () => {
    await abrir();

    const receita = screen.getByRole('heading', { level: 2, name: 'Receita' }).closest('section') as HTMLElement;
    expect(within(receita).getByText('Lançamento fora do acumulado')).toBeInTheDocument();
    expect(within(receita).queryByText('Registro repetido')).not.toBeInTheDocument();
    const emp = screen.getByRole('heading', { level: 2, name: 'Empenhos' }).closest('section') as HTMLElement;
    expect(within(emp).getByText('Registro repetido')).toBeInTheDocument();
    expect(within(emp).queryByText('Despesa de consórcio em duas linhas')).not.toBeInTheDocument();
  });

  it('grupo sem casos não aparece', async () => {
    await abrir({
      secao: discrepancias({
        grupos: [FORA_DO_ACUMULADO, grupo('so_tce', 'Grupo vazio (exemplo)', 0, [])],
      }),
    });

    expect(screen.queryByText('Grupo vazio (exemplo)')).not.toBeInTheDocument();
    expect(screen.getByText('Lançamento fora do acumulado')).toBeInTheDocument();
  });

  it('área sem grupo não deixa título solto', async () => {
    await abrir({ secao: discrepancias({ grupos: [FORA_DO_ACUMULADO] }) });

    await screen.findByRole('heading', { name: 'Os totais, para conferir' });
    expect(screen.queryByRole('heading', { level: 2, name: 'Empenhos' })).not.toBeInTheDocument();
  });

  it('grupo grande mostra dez casos e abre o resto em "ver todos", sem mudar o total', async () => {
    const itens = Array.from({ length: 12 }, (_, i) =>
      casoDeEmpenho({ numero: 100 + i, id: `id-${i}`, betha: 10, diferenca: 10, valor: 10 }),
    );
    await abrir({ secao: discrepancias({ grupos: [grupo('empenho_ausente', 'Muitos (exemplo)', 120, itens)] }) });
    const secao = grupoNaTela('Muitos (exemplo)');
    expect(within(secao).getAllByRole('row')).toHaveLength(11);
    expect(within(secao).queryByText(/nº 110/)).not.toBeInTheDocument();

    await userEvent.click(within(secao).getByRole('button', { name: 'Ver todos os 12' }));

    expect(within(secao).getAllByRole('row')).toHaveLength(13);
    expect(within(secao).getByText(/nº 111/)).toBeInTheDocument();
    expect(within(secao).getByTestId('total-do-grupo')).toHaveTextContent(reais('120,00'));
    expect(within(secao).queryByRole('button')).not.toBeInTheDocument();
  });

  it('grupo de até dez casos não tem o botão', async () => {
    await abrir();

    expect(within(grupoNaTela('Registro repetido')).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Discrepancias: cada caso', () => {
  it('receita: entidade, natureza, mês, os dois valores e o lado que registra mais', async () => {
    await abrir();

    const linha = linhaDo('Lançamento fora do acumulado');
    expect(linha).toHaveTextContent('17135011 · FMS');
    expect(linha).toHaveTextContent('Convênio da saúde (exemplo)');
    expect(linha).not.toHaveTextContent('Principal');
    expect(linha).toHaveTextContent('maio');
    expect(linha).toHaveTextContent(reais('1.300,00'));
    expect(linha).toHaveTextContent(reais('1.000,00'));
    expect(linha).toHaveTextContent(`${reais('300,00')} a mais no Portal da Transparência`);
    expect(linha).toHaveTextContent('Nota do caso (exemplo).');
  });

  it('caso em vários meses lista os meses', async () => {
    await abrir();

    expect(linhaDo('Só no TCE-SC')).toHaveTextContent('janeiro e fevereiro');
  });

  it('caso em mais de três meses abrevia os nomes, sem omitir nenhum', async () => {
    const meses = [1, 2, 3, 12].map((mes) => ({ mes, betha: 10, tce: 5, diferenca: 5 }));
    await abrir({
      secao: discrepancias({ grupos: [grupo('fora_do_acumulado', 'Quatro (exemplo)', 300, [caso({ meses })])] }),
    });

    expect(linhaDo('Quatro (exemplo)')).toHaveTextContent('jan, fev, mar e dez');
  });

  it('diferença do TCE-SC diz o lado, nunca o sinal', async () => {
    const { container } = await abrir();

    expect(linhaDo('Só no TCE-SC')).toHaveTextContent(`${reais('428,37')} a mais no TCE`);
    expect(container.textContent).not.toMatch(/[-−]\s*R\$/);
  });

  it('empenho: número, data, a fonte em que está e o valor do lado dela', async () => {
    await abrir();

    const linha = linhaDo('Registro sem execução e sem par no TCE-SC');
    expect(linha).toHaveTextContent('Empenho nº 340 · SAMAE');
    expect(linha).toHaveTextContent('só no Portal da Transparência');
    expect(linha).toHaveTextContent('01/04/2025');
    expect(linha).toHaveTextContent(`${reais('20.000,00')} a mais no Portal da Transparência`);
    const so = linhaDo('Empenho só no TCE-SC');
    expect(so).toHaveTextContent('só no TCE-SC');
    expect(so).toHaveTextContent(`${reais('500,00')} a mais no TCE`);
  });

  it('despesa: mostra o que difere em cada etapa', async () => {
    await abrir();

    const linha = linhaDo('Despesa de consórcio em duas linhas');
    expect(linha).toHaveTextContent('Despesa orçamentária · SAMAE');
    expect(linha).toHaveTextContent(`liquidado ${reais('100,00')}`);
    expect(linha).toHaveTextContent(`pago ${reais('150,00')}`);
  });

  it('natureza dividida em dois grupos diz de quanto é a diferença inteira', async () => {
    await abrir({
      secao: discrepancias({
        grupos: [grupo('fora_do_acumulado', 'Parte (exemplo)', 300, [caso({ diferencaDaNatureza: 320.5 })])],
      }),
    });

    expect(linhaDo('Parte (exemplo)')).toHaveTextContent(`parte dos ${reais('320,50')} da natureza`);
  });

  it('valor em meses diferentes não diz lado: a soma do ano é igual', async () => {
    await abrir({
      secao: discrepancias({
        grupos: [
          grupo('mes_diferente', 'Mesmo valor em meses diferentes', 80, [
            caso({ diferenca: 0, diferencaBetha: 80, diferencaTce: 80, valor: 80 }),
          ]),
        ],
      }),
    });

    const linha = linhaDo('Mesmo valor em meses diferentes');
    expect(linha).toHaveTextContent(`${reais('80,00')} em meses diferentes`);
    expect(linha).not.toHaveTextContent('a mais');
  });

  it('evidência da conferência à mão aparece junto da nota', async () => {
    await abrir();

    expect(linhaDo('Mesmo valor em duas rubricas')).toHaveTextContent('Só um exemplo foi conferido à mão (exemplo).');
  });
});

describe('Discrepancias: selo de situação', () => {
  it('confirmado no portal diz a data', async () => {
    await abrir();

    expect(linhaDo('Lançamento fora do acumulado')).toHaveTextContent('Confirmado no portal em 01/11/2026');
  });

  it('"Confirmado no portal" só aparece nos casos confirmados', async () => {
    await abrir();

    const linhas = screen.getAllByRole('row').filter((l) => l.textContent?.includes('Confirmado no portal'));
    expect(linhas).toHaveLength(2);
    expect(linhaDo('Mesmo valor em duas rubricas')).not.toHaveTextContent('Confirmado no portal');
    expect(linhaDo('Registro repetido')).not.toHaveTextContent('Confirmado no portal');
    expect(linhaDo('Despesa de consórcio em duas linhas')).not.toHaveTextContent('Confirmado no portal');
  });

  it('confirmado em parte não diz que confirmou o valor inteiro', async () => {
    await abrir();

    expect(linhaDo('Mesmo valor em duas rubricas')).toHaveTextContent('Confirmado em parte');
  });

  it('calculado diz que é provável', async () => {
    await abrir();

    expect(linhaDo('Registro repetido')).toHaveTextContent('Calculado (provável)');
  });

  it('o valor que mudou depois da conferência sai como "Rever"', async () => {
    await abrir();

    expect(linhaDo('Despesa de consórcio em duas linhas')).toHaveTextContent('Rever');
  });
});

describe('Discrepancias: o que cada situação quer dizer', () => {
  const legenda = () => screen.getByRole('region', { name: 'O que diz a coluna Situação' });

  it.each([
    ['Confirmado no portal', 'Conferido à mão no Portal da Transparência, na data indicada'],
    ['Confirmado em parte', 'Só um exemplo foi conferido à mão, e a nota do caso diz qual'],
    ['Calculado (provável)', 'Ninguém conferiu este caso no portal'],
    ['Rever', 'o valor mudou depois'],
  ])('"%s" vem com a explicação', async (rotulo, explicacao) => {
    await abrir();

    const termo = within(legenda()).getByText(rotulo);
    expect(termo.closest('div')).toHaveTextContent(explicacao);
  });

  it('confirmado no portal avisa que não confirma a causa da diferença', async () => {
    await abrir();

    expect(legenda()).toHaveTextContent('Confirma o que o portal mostra, não a causa da diferença.');
  });

  it('sem nenhum caso, não há coluna Situação para explicar', async () => {
    await abrir({ secao: discrepancias({ grupos: [] }) });

    expect(screen.queryByRole('region', { name: 'O que diz a coluna Situação' })).toBeNull();
  });
});

describe('Discrepancias: a abertura', () => {
  it('diz o que é a seção e quantos casos há', async () => {
    await abrir();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Em 2025, 8 casos em que o Portal da Transparência e o TCE-SC não coincidem.',
    );
    expect(screen.getByText(/cada valor que ficou fora do número principal/)).toBeInTheDocument();
  });

  it('diz que diferença entre fontes não indica, por si só, um problema, na frase combinada', async () => {
    await abrir();

    expect(screen.getByText(new RegExp(FRASE_PERMITIDA.replace(/[.,]/g, '.')))).toBeInTheDocument();
  });

  it('a conta da receita fecha, lida da tela', async () => {
    await abrir();

    const conta = await screen.findByRole('group', { name: 'A conta da receita' });
    const { parcelas, total } = contaNaTela(conta);
    expect(parcelas).toEqual([120000050, 870000030]);
    expect(total).toBe(990000080);
  });

  it('a conta da despesa fecha, lida da tela', async () => {
    await abrir();

    const conta = await screen.findByRole('group', { name: 'A conta da despesa' });
    const { parcelas, total } = contaNaTela(conta);
    expect(parcelas).toEqual([1079165253, 12388732]);
    expect(total).toBe(1091553985);
  });

  it('a conta dos empenhos fecha com o totalizador, e o que só o TCE-SC tem fica fora', async () => {
    await abrir();

    const conta = await screen.findByRole('group', { name: 'A conta dos empenhos' });
    const { parcelas, total } = contaNaTela(conta);
    expect(parcelas).toEqual([100000, 2030000]);
    expect(total).toBe(2130000);
    expect(conta).toHaveTextContent(`Só o TCE-SC registra mais ${reais('500,00')}, fora desta conta.`);
  });

  it('são três contas, uma por área, sem nenhum total que some as áreas', async () => {
    await abrir();
    await screen.findByRole('group', { name: 'A conta dos empenhos' });

    expect(screen.getAllByRole('group', { name: /^A conta d/ })).toHaveLength(3);
    // Receita 9.900.000,80 + despesa 10.915.539,85 + empenhos 21.300,00.
    expect(document.body.textContent).not.toContain('20.836.840,65');
  });

  it('a conta não aponta para a própria seção', async () => {
    await abrir();

    const conta = await screen.findByRole('group', { name: 'A conta da receita' });
    expect(within(conta).queryByRole('link')).not.toBeInTheDocument();
  });

  it('avisa que a soma dos grupos, em módulo, pode não repetir a conta', async () => {
    await abrir();
    await screen.findByRole('group', { name: 'A conta da receita' });

    expect(screen.getByText(/cada grupo soma os casos sem sinal/)).toBeInTheDocument();
  });

  it('ano em curso: receita com o que aguarda; despesa sem conta, dizendo por quê', async () => {
    await abrir({ secao: discrepanciasParciais(), receita: receitasParciais(), despesa: despesasParciais() });

    const conta = await screen.findByRole('group', { name: 'A conta da receita' });
    const { parcelas, total } = contaNaTela(conta);
    expect(parcelas).toEqual([120000050, 30000025, 40000010]);
    expect(total).toBe(190000085);
    expect(screen.queryByRole('group', { name: 'A conta da despesa' })).not.toBeInTheDocument();
    expect(screen.getByText(/No ano em curso, a despesa não tem esta conta/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Até setembro de 2025');
  });

  it('sem nenhum caso, a manchete diz que as fontes mostram os mesmos números', async () => {
    await abrir({ secao: discrepancias({ grupos: [] }) });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Em 2025, o Portal da Transparência e o TCE-SC mostram os mesmos números.',
    );
  });
});

describe('Discrepancias: aguardando o TCE-SC', () => {
  const pendencia = () => screen.getByRole('region', { name: 'Aguardando o TCE-SC' });

  it('vem à parte dos grupos, com os totais da resposta e sem somar receita com despesa', async () => {
    await abrir({ secao: discrepanciasParciais() });

    expect(pendencia()).toHaveTextContent(`Receita: ${reais('400.000,10')}`);
    expect(pendencia()).toHaveTextContent(`Empenhos: ${reais('14.233.097,48')} em 956 empenhos`);
    expect(pendencia()).toHaveTextContent('Prefeitura · outubro');
    expect(pendencia()).not.toHaveTextContent('14.633.097,58');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('8 casos');
  });

  it('não usa palavra de problema nem selo de situação', async () => {
    await abrir({ secao: discrepanciasParciais() });

    expect(pendencia().textContent).not.toMatch(/problema|diverg|discrep|falha|\berros?\b|irregular|suspeit/i);
    expect(within(pendencia()).queryByText(/Calculado/)).not.toBeInTheDocument();
  });

  it('sem nada aguardando, o bloco não aparece', async () => {
    await abrir();

    expect(screen.queryByRole('region', { name: 'Aguardando o TCE-SC' })).not.toBeInTheDocument();
  });
});

describe('Discrepancias: texto e dados que não saem', () => {
  it('nenhum termo proibido; "erro" e "irregularidade" só na frase permitida', async () => {
    const { container } = await abrir({ secao: discrepanciasParciais() });
    await screen.findByRole('heading', { name: 'Os totais, para conferir' });

    const texto = container.textContent ?? '';
    expect(texto).toContain(FRASE_PERMITIDA);
    expect(texto.replace(FRASE_PERMITIDA, '')).not.toMatch(TEXTO_PROIBIDO);
  });

  it('sem coluna de credor nem de histórico', async () => {
    const { container } = await abrir();
    await screen.findByRole('heading', { name: 'Os totais, para conferir' });

    expect(container.textContent).not.toMatch(/credor|histórico/i);
  });

  // O contrato é estrito: se a API vazar o nome, a página recusa a resposta inteira, em vez de mostrar.
  it('resposta com credor é recusada, e o nome não chega à tela', async () => {
    const secao = discrepancias({ grupos: [] });
    const comCredor = {
      ...secao,
      grupos: [{ ...FORA_DO_ACUMULADO, itens: [{ ...FORA_DO_ACUMULADO.itens[0], credor: 'NOME DE PESSOA' }] }],
    };
    instalar({ secao: comCredor });

    render(<Discrepancias {...PROPS} />);

    expect(await screen.findByText(/Não foi possível carregar: Resposta inesperada/)).toBeInTheDocument();
    expect(screen.queryByText(/NOME DE PESSOA/)).not.toBeInTheDocument();
  });

  it('resposta com protocolo é recusada, e o número não chega à tela', async () => {
    const secao = discrepancias({ grupos: [] });
    const comProtocolo = {
      ...secao,
      grupos: [{ ...FORA_DO_ACUMULADO, itens: [{ ...FORA_DO_ACUMULADO.itens[0], protocolo: 'e-SIC 999/2026' }] }],
    };
    instalar({ secao: comProtocolo });

    render(<Discrepancias {...PROPS} />);

    expect(await screen.findByText(/Não foi possível carregar: Resposta inesperada/)).toBeInTheDocument();
    expect(screen.queryByText(/999\/2026/)).not.toBeInTheDocument();
  });
});

describe('Discrepancias: ano sem conferência', () => {
  it('explica o que falta, sem número nenhum, e não pede a comparação', async () => {
    const { container, fake } = await abrir({ secao: semConferencia() });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ainda não dá para conferir 2025.');
    expect(container).toHaveTextContent('Falta publicar: receitas do TCE-SC, empenhos do TCE-SC.');
    expect(container.textContent).not.toMatch(/R\$/);
    expect(fake.pedidos).not.toContain('/api/conferencias?ano=2025');
    expect(fake.pedidos).not.toContain('/api/receitas?ano=2025&entidade=');
  });

  it('continua com o filtro de ano, para sair dali', async () => {
    await abrir({ secao: semConferencia() });

    expect(screen.getByLabelText('Ano')).toHaveValue('2025');
  });

  it('erro da API aparece, sem número, e com o filtro de ano', async () => {
    new FetchFake()
      .responder('/api/discrepancias?ano=2025', { erro: 'Sem dados de receitas para 2025' }, 404)
      .instalar();

    const { container } = render(<Discrepancias {...PROPS} />);

    expect(await screen.findByText('Não foi possível carregar: Sem dados de receitas para 2025')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/R\$/);
    expect(screen.getByLabelText('Ano')).toHaveValue('2025');
  });

  it('enquanto carrega, avisa', () => {
    const fake = instalar();
    fake.segurar = true;

    render(<Discrepancias {...PROPS} />);

    expect(screen.getByText('Carregando os números…')).toBeInTheDocument();
  });
});

describe('Discrepancias: filtro de entidade do App', () => {
  const dois = discrepancias({
    grupos: [
      grupo('fora_do_acumulado', 'Dois (exemplo)', 500, [
        caso({ id: 'a', valor: 100, diferenca: 100, natureza: '11111111' }),
        caso({ id: 'b', valor: 150.1, diferenca: 150.1, natureza: '22222222' }),
        caso({ entidade: 'SAMAE', codigoEntidade: '2473', valor: 249.9, diferenca: 249.9, natureza: '33333333' }),
      ]),
      SEM_EXECUCAO,
    ],
  });

  it('mostra só os casos da entidade, com o total deles, e o grupo sem casos dela some', async () => {
    await abrir({ secao: dois, entidade: '319' });

    const secao = grupoNaTela('Dois (exemplo)');
    expect(within(secao).getAllByRole('row')).toHaveLength(3);
    expect(within(secao).queryByText('33333333')).not.toBeInTheDocument();
    expect(within(secao).getByTestId('total-do-grupo')).toHaveTextContent(reais('250,10'));
    expect(screen.queryByText('Registro sem execução e sem par no TCE-SC')).not.toBeInTheDocument();
  });

  it('a manchete conta só os casos da entidade', async () => {
    await abrir({ secao: dois, entidade: '319' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Em 2025, 2 casos');
  });

  it('as contas pedem à API o recorte da entidade', async () => {
    const { fake } = await abrir({ secao: dois, entidade: '319' });
    await screen.findByRole('group', { name: 'A conta da receita' });

    expect(fake.pedidos).toContain('/api/receitas?ano=2025&entidade=319');
    expect(fake.pedidos).toContain('/api/despesas/resumo?ano=2025&entidade=319');
    expect(fake.pedidos).toContain('/api/despesas/empenhos/resumo?ano=2025&entidade=319');
  });

  it('os empenhos da entidade somam na conta, sem o totalizador do município', async () => {
    await abrir({ secao: dois, entidade: '2473' });

    const conta = await screen.findByRole('group', { name: 'A conta dos empenhos' });
    const { parcelas, total } = contaNaTela(conta);
    expect(parcelas).toEqual([100000, 2000000]);
    expect(total).toBe(2100000);
  });

  it('o aguardando fica só com o da entidade', async () => {
    await abrir({
      secao: discrepanciasParciais(),
      receita: receitasParciais(),
      despesa: despesasParciais(),
      entidade: '728',
    });

    const pendencia = screen.getByRole('region', { name: 'Aguardando o TCE-SC' });
    expect(pendencia).toHaveTextContent(`Receita: ${reais('300.000,10')}`);
    expect(pendencia).not.toHaveTextContent('Empenhos:');
  });

  it('os totais ficam só com a entidade', async () => {
    await abrir({ secao: dois, entidade: '319' });

    const receita = (await screen.findByRole('heading', { name: 'Receita arrecadada por entidade' })).closest(
      'section',
    ) as HTMLElement;
    expect(within(receita).getByText('FMS')).toBeInTheDocument();
    expect(within(receita).queryByText('Prefeitura')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Câmara Municipal' })).not.toBeInTheDocument();
  });

  it('o filtro aparece na página, para quem chega com ele ligado poder soltar', async () => {
    await abrir({ secao: dois, entidade: '319' });

    expect(screen.getByRole('button', { name: 'FMS' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Discrepancias: os totais, para conferir', () => {
  const secao = async (titulo: string) =>
    (await screen.findByRole('heading', { name: titulo })).closest('section') as HTMLElement;

  it('vêm abaixo dos grupos', async () => {
    await abrir();

    const totais = await screen.findByRole('heading', { name: 'Os totais, para conferir' });
    const ultimo = grupoNaTela('Empenho só no TCE-SC');
    expect(ultimo.compareDocumentPosition(totais) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('o total por entidade fica neutro, mesmo diferente, e diz qual fonte registra mais', async () => {
    await abrir();

    const linha = within(await secao('Receita arrecadada por entidade'))
      .getByText('FMS')
      .closest('tr') as HTMLElement;
    expect(linha).toHaveTextContent(`${reais('50.000,00')} a mais no Portal da Transparência`);
    expect(linha.querySelector('.vermelho')).toBeNull();
  });

  it('o mês fica neutro e lista as rubricas que formam a diferença', async () => {
    await abrir();

    const meses = await secao('Receita mês a mês');
    expect(within(meses).getByText(/FMS 17135011 \(50 mil\)/)).toBeInTheDocument();
    expect(meses.querySelector('.vermelho')).toBeNull();
  });

  it('mês com mais de quatro rubricas mostra as quatro primeiras e conta o resto', async () => {
    const parcelas = ['1', '2', '3', '4', '5', '6'].map((natureza) => ({
      mes: 2,
      ent: '319',
      entidade: 'FMS',
      natureza,
      diferenca: 1000,
    }));
    await abrir({
      conferencia: conferenciaGravada({
        receitaPorMes: [{ mes: 2, betha: 7000, tce: 1000, diferenca: 6000, parcelas }],
      }),
    });

    const meses = await secao('Receita mês a mês');
    expect(within(meses).getByText(/FMS 4 \(1 mil\)/)).toBeInTheDocument();
    expect(within(meses).queryByText(/FMS 5 \(1 mil\)/)).not.toBeInTheDocument();
    expect(meses).toHaveTextContent('· e mais 2');
  });

  it('com o filtro, o mês soma só as rubricas da entidade', async () => {
    const parcelas = [
      { mes: 2, ent: '319', entidade: 'FMS', natureza: '1', diferenca: 1000.1 },
      { mes: 2, ent: '2473', entidade: 'SAMAE', natureza: '2', diferenca: 2000 },
    ];
    await abrir({
      entidade: '319',
      conferencia: conferenciaGravada({
        receitaPorMes: [{ mes: 2, betha: 4000, tce: 1000, diferenca: 3000.1, parcelas }],
      }),
    });

    const meses = await secao('Receita mês a mês');
    expect(meses).toHaveTextContent(`${reais('1.000,10')} a mais no Portal da Transparência`);
    expect(meses).not.toHaveTextContent('SAMAE');
  });

  it('a Câmara vem à parte, dizendo que só o TCE-SC a publica', async () => {
    await abrir();

    expect(await screen.findByRole('heading', { name: 'Câmara Municipal' })).toBeInTheDocument();
    expect(screen.getByText(/A Câmara não está no Portal da Transparência da Prefeitura/)).toBeInTheDocument();
  });

  it('no exercício parcial, avisa até onde o TCE-SC tem dados', async () => {
    await abrir({ secao: discrepanciasParciais() });

    expect(screen.getByText(/O TCE-SC recebe os dados com atraso/)).toHaveTextContent('receitas até setembro');
  });

  it('as coletas comparadas ficam registradas', async () => {
    await abrir();

    expect(await screen.findByText(/Coletas comparadas/)).toBeInTheDocument();
  });

  it('se a comparação falhar, os grupos continuam e o erro aparece', async () => {
    await abrir({ conferencia: {} });

    expect(await screen.findByText(/Não foi possível carregar: Resposta inesperada/)).toBeInTheDocument();
    expect(screen.getByText('Lançamento fora do acumulado')).toBeInTheDocument();
  });
});

describe('Discrepancias: no App', () => {
  const ANOS = {
    anos: [2025],
    exemplo: false,
    atualizadoEm: { 2025: '2025-03-01T12:00:00.000Z' },
    entidades: ENTIDADES,
  };

  beforeEach(() => {
    history.replaceState(null, '', '/');
    vi.stubGlobal('scrollTo', () => {});
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });

  it.each(['/discrepancias', '/#conferencia'])('%s abre a seção', async (endereco) => {
    instalar().responder('/api/anos', ANOS);
    history.replaceState(null, '', endereco);

    render(<App />);

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('8 casos');
    expect(screen.getByRole('link', { name: 'Discrepâncias' })).toHaveAttribute('aria-current', 'page');
    expect(document.title).toBe('Discrepâncias entre as fontes · Orleans em Dados');
  });

  it('a aba não se chama mais "Conferência"', async () => {
    instalar().responder('/api/anos', ANOS);
    history.replaceState(null, '', '/discrepancias');

    render(<App />);
    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByRole('link', { name: 'Conferência' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Onde as fontes divergem' })).toHaveAttribute('href', '/discrepancias');
  });
});

describe('caso de rubricas que se compensam', () => {
  const compensado = caso({
    natureza: null,
    descricao: null,
    betha: null,
    tce: null,
    diferenca: 0,
    valor: 15312.12,
    meses: [{ mes: 4, betha: null, tce: null, diferenca: 0 }],
    compensacao: {
      aMenos: { natureza: '17295101', betha: 180674.65, tce: 195986.77 },
      aMais: { natureza: '24299901', betha: 5047727.72, tce: 5032415.6 },
    },
    nota: 'Nota da reclassificação (exemplo).',
  });

  const abrirCaso = async () => {
    await abrir({
      secao: discrepancias({ grupos: [grupo('reclassificacao', 'Valor em outra rubrica', 15312.12, [compensado])] }),
    });
    return linhaDo('Valor em outra rubrica');
  };

  it('mostra as duas rubricas numa linha só, sem descrição de sub-rubrica', async () => {
    const linha = await abrirCaso();
    expect(linha).toHaveTextContent('17295101 e 24299901');
    expect(within(grupoNaTela('Valor em outra rubrica')).getAllByRole('row')).toHaveLength(2);
    expect(linha.querySelector('.historico')).toBeNull();
  });

  it('cada coluna traz o valor de cada rubrica na fonte', async () => {
    const linha = await abrirCaso();
    const coluna = (rotulo: string) => linha.querySelector(`td[data-rotulo="${rotulo}"]`);
    expect(coluna('Portal da Transparência')).toHaveTextContent(`17295101: R$${NBSP}180.674,65`);
    expect(coluna('Portal da Transparência')).toHaveTextContent(`24299901: R$${NBSP}5.047.727,72`);
    expect(coluna('TCE-SC')).toHaveTextContent(`17295101: R$${NBSP}195.986,77`);
    expect(coluna('TCE-SC')).toHaveTextContent(`24299901: R$${NBSP}5.032.415,60`);
  });

  it('a diferença diz que é entre rubricas e sem efeito no total, sem falar em meses diferentes', async () => {
    const linha = await abrirCaso();
    const celula = linha.querySelector('td[data-rotulo="Diferença"]');
    expect(celula).toHaveTextContent(`R$${NBSP}15.312,12 entre rubricas`);
    expect(celula).toHaveTextContent('sem efeito no total');
    expect(celula).not.toHaveTextContent('meses diferentes');
  });
});

const ladoDaSaude = (coluna: string) => ({
  coluna,
  lado: `no ${coluna}`,
  nome: `${coluna}, demonstrativo`,
  url: `https://${coluna.toLowerCase()}.exemplo`,
});

const discrepanciasDaSaude = () => ({
  disponivel: true,
  faltando: [],
  grupos: [
    {
      id: 'indices',
      rotulo: 'Índice de 15%: SIOPS × SICONFI',
      explicacao: 'O valor aplicado em saúde nas duas fontes.',
      fonteA: ladoDaSaude('SIOPS'),
      fonteB: ladoDaSaude('SICONFI'),
      casos: [
        {
          ano: 2017,
          item: 'Aplicado em saúde',
          a: { valor: 1000, percentual: 21.5 },
          b: { valor: 1100, percentual: 22.4 },
          diferenca: 100,
          maior: 'b',
          nota: null,
        },
      ],
    },
    {
      id: 'mortalidade',
      rotulo: 'Mortalidade infantil: DATASUS × IBGE',
      explicacao: 'A mesma base republicada: checagem da conta.',
      fonteA: ladoDaSaude('DATASUS'),
      fonteB: ladoDaSaude('IBGE'),
      casos: [
        {
          ano: 2024,
          item: 'Mortalidade infantil, por mil nascidos vivos',
          a: { valor: 14.71, percentual: null },
          b: { valor: 15, percentual: null },
          diferenca: 0.29,
          maior: 'b',
          nota: null,
        },
      ],
    },
  ],
});

describe('Discrepancias: Saúde', () => {
  const blocoDaSaude = async () => {
    await screen.findByRole('heading', { level: 2, name: 'Saúde' });
    return screen.getByRole('region', { name: 'Saúde' });
  };
  const linhaDoCaso = (bloco: HTMLElement, caso: string) => within(bloco).getByText(caso).closest('tr') as HTMLElement;

  it('o bloco da Saúde vem no fim, com cada grupo e as fontes de cada um', async () => {
    await abrir({ saude: discrepanciasDaSaude() });

    const bloco = await blocoDaSaude();
    expect(
      within(bloco).getByRole('heading', { level: 3, name: 'Índice de 15%: SIOPS × SICONFI' }),
    ).toBeInTheDocument();
    expect(within(bloco).getByRole('link', { name: 'SIOPS, demonstrativo' })).toHaveAttribute(
      'href',
      'https://siops.exemplo',
    );
    const linha = linhaDoCaso(bloco, '2017 · Aplicado em saúde');
    expect(linha.querySelector('td[data-rotulo="SIOPS"]')).toHaveTextContent(`${reais('1.000,00')}21,50%`);
    expect(linha).toHaveTextContent(`${reais('100,00')} a mais no SICONFI`);
  });

  it('a mortalidade é taxa por mil, não reais', async () => {
    await abrir({ saude: discrepanciasDaSaude() });

    const linha = linhaDoCaso(await blocoDaSaude(), '2024 · Mortalidade infantil, por mil nascidos vivos');
    expect(linha.querySelector('td[data-rotulo="DATASUS"]')).toHaveTextContent('14,71 por mil');
    expect(linha).toHaveTextContent('0,29 por mil a mais no IBGE');
    expect(linha).not.toHaveTextContent('R$');
  });

  it('sem caso, o bloco some, sem título solto', async () => {
    await abrir();

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('heading', { level: 2, name: 'Saúde' })).not.toBeInTheDocument();
  });
});

describe('Discrepancias: Educação', () => {
  const blocoDeEducacao = async () => {
    await screen.findByRole('heading', { level: 2, name: 'Educação' });
    return screen.getByRole('region', { name: 'Educação' });
  };
  const linhaDoCaso = (bloco: HTMLElement, caso: string) => within(bloco).getByText(caso).closest('tr') as HTMLElement;

  it('valor diferente com percentual igual: os dois valores, os dois percentuais e o lado que registra mais', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });

    const linha = linhaDoCaso(await blocoDeEducacao(), '2021 · Aplicação em educação');
    expect(linha.querySelector('td[data-rotulo="SIOPE"]')).toHaveTextContent(`${reais('1.000,00')}23,28%`);
    expect(linha.querySelector('td[data-rotulo="SICONFI"]')).toHaveTextContent(`${reais('986,45')}23,28%`);
    expect(linha).toHaveTextContent(`${reais('13,55')} a mais no SIOPE`);
  });

  it('sem o valor de uma fonte: travessão, os percentuais, a nota, e nenhuma diferença em reais', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });

    const linha = linhaDoCaso(await blocoDeEducacao(), '2020 · Fundeb na remuneração');
    expect(linha.querySelector('td[data-rotulo="SIOPE"]')).toHaveTextContent('—80,66%');
    expect(linha.querySelector('td[data-rotulo="SICONFI"]')).toHaveTextContent(`${reais('800,00')}87,13%`);
    const diferenca = linha.querySelector('td[data-rotulo="Diferença"]');
    expect(diferenca).toHaveTextContent('sem valor para comparar');
    expect(diferenca).not.toHaveTextContent('R$');
    expect(linha).toHaveTextContent('só os percentuais ficam lado a lado');
  });

  it('o gasto não tem percentual, e um centavo também aparece', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });

    const linha = linhaDoCaso(await blocoDeEducacao(), '2023 · Gasto liquidado');
    expect(linha).toHaveTextContent(`${reais('0,01')} a mais no SIOPE`);
    expect(linha).not.toHaveTextContent('%');
  });

  it('as colunas e o lado seguem as fontes do grupo: SICONFI × Portal da Transparência', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });

    const grupo = within(await blocoDeEducacao()).getByRole('region', { name: 'Função 12 (exemplo)' });
    expect(within(grupo).getByRole('columnheader', { name: 'Portal da Transparência' })).toBeInTheDocument();
    expect(within(grupo).queryByRole('columnheader', { name: 'SIOPE' })).not.toBeInTheDocument();
    expect(grupo).toHaveTextContent(`${reais('0,01')} a mais no Portal da Transparência`);
  });

  it('cada grupo traz a explicação e o link das duas fontes', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });

    const grupo = within(await blocoDeEducacao()).getByRole('region', { name: 'Índices (exemplo)' });
    expect(grupo).toHaveTextContent('Explicação dos índices (exemplo).');
    expect(within(grupo).getByRole('link', { name: 'SIOPE, Anexo 8' })).toHaveAttribute(
      'href',
      'https://siope.exemplo/anexo8',
    );
    expect(within(grupo).getByRole('link', { name: 'SICONFI, RREO Anexo 14' })).toHaveAttribute(
      'href',
      'https://siconfi.exemplo/rreo',
    );
  });

  it('o bloco diz que não depende do filtro de ano e fica fora da conta do ano', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });

    expect(await blocoDeEducacao()).toHaveTextContent(/não depende do filtro de ano/);
    expect(await blocoDeEducacao()).toHaveTextContent(/fora da conta do ano/);
  });

  it('a manchete do ano não conta os casos de Educação', async () => {
    await abrir({ educacao: discrepanciasDeEducacao() });
    await blocoDeEducacao();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Em 2025, 8 casos');
  });

  it('trocar o ano não muda o bloco nem pede de novo', async () => {
    const fake = instalar({ educacao: discrepanciasDeEducacao() }).responder(
      '/api/discrepancias?ano=2024',
      semConferencia(),
    );
    const { rerender } = render(<Discrepancias {...PROPS} />);
    await blocoDeEducacao();

    rerender(<Discrepancias {...PROPS} ano={2024} />);
    await screen.findByText('Ainda não dá para conferir 2024.');

    expect(linhaDoCaso(await blocoDeEducacao(), '2021 · Aplicação em educação')).toBeInTheDocument();
    expect(fake.pedidos.filter((p) => p === '/api/educacao/discrepancias')).toHaveLength(1);
  });

  it('ano sem conferência: o bloco continua, com os anos de sempre', async () => {
    await abrir({ secao: semConferencia(), educacao: discrepanciasDeEducacao() });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ainda não dá para conferir 2025.');
    expect(linhaDoCaso(await blocoDeEducacao(), '2023 · Gasto liquidado')).toBeInTheDocument();
  });

  it('o filtro de entidade não recorta o bloco', async () => {
    await abrir({ educacao: discrepanciasDeEducacao(), entidade: '319' });

    expect(linhaDoCaso(await blocoDeEducacao(), '2021 · Aplicação em educação')).toBeInTheDocument();
  });

  it('sem coleta de uma das fontes, o bloco some e o resto segue', async () => {
    await abrir({ educacao: { disponivel: false, faltando: ['siconfi_indices'], grupos: [] } });
    await screen.findByRole('heading', { name: 'Os totais, para conferir' });

    expect(screen.queryByRole('heading', { level: 2, name: 'Educação' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('siconfi_indices');
  });

  it('sem nenhuma diferença, não deixa título solto', async () => {
    const { fake } = await abrir({ educacao: discrepanciasDeEducacao({ grupos: [] }) });
    await screen.findByRole('heading', { name: 'Os totais, para conferir' });

    expect(fake.pedidos).toContain('/api/educacao/discrepancias');
    expect(screen.queryByRole('heading', { level: 2, name: 'Educação' })).not.toBeInTheDocument();
  });

  it('se o bloco falhar, os casos do ano seguem e o erro aparece', async () => {
    await abrir({ educacao: {} });

    expect(
      await screen.findByText(/Não foi possível carregar: Resposta inesperada de \/api\/educacao/),
    ).toBeInTheDocument();
    expect(screen.getByText('Lançamento fora do acumulado')).toBeInTheDocument();
  });

  it('sem termo proibido, sem rótulo de problema e sem hipótese de causa', async () => {
    const { container } = await abrir({ educacao: discrepanciasDeEducacao() });
    const bloco = await blocoDeEducacao();

    const texto = bloco.textContent ?? '';
    expect(texto).not.toMatch(TEXTO_PROIBIDO);
    expect(texto).not.toMatch(/problema|causa|motivo|emenda|\b119\b/i);
    expect((container.textContent ?? '').replace(FRASE_PERMITIDA, '')).not.toMatch(TEXTO_PROIBIDO);
  });
});

describe('Discrepancias: despesa por função', () => {
  const FUNCAO = grupo('funcao_pago', 'Despesa por função: pago', 10.5, [
    caso({
      area: 'funcao',
      entidade: 'Total sem a Câmara',
      codigoEntidade: null,
      natureza: null,
      descricao: null,
      mes: null,
      betha: null,
      tce: 100,
      dca: 110.5,
      maior: 'dca',
      diferenca: 10.5,
      diferencaBetha: null,
      diferencaTce: null,
      valor: 10.5,
      nota: 'No pago, o SICONFI registra R$ 10,50 a mais.',
    }),
  ]);

  it('o grupo sai em bloco próprio, com o valor de cada fonte e o lado que registra mais', async () => {
    await abrir({ secao: discrepancias({ grupos: [FUNCAO] }) });

    const bloco = screen.getByRole('region', { name: 'Despesa por função: pago' });
    expect(within(bloco).getByRole('columnheader', { name: 'SICONFI' })).toBeInTheDocument();
    expect(within(bloco).queryByRole('columnheader', { name: 'Portal da Transparência' })).not.toBeInTheDocument();
    const linha = within(bloco)
      .getByText(/Total sem a Câmara/)
      .closest('tr') as HTMLElement;
    expect(linha).toHaveTextContent(reais('110,50'));
    expect(linha).toHaveTextContent(reais('100,00'));
    expect(linha).toHaveTextContent(`${reais('10,50')} a mais no SICONFI`);
  });

  it('a manchete não atribui o caso só a o Portal da Transparência e o TCE-SC', async () => {
    await abrir({ secao: discrepancias({ grupos: [FUNCAO] }) });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('em que as fontes não coincidem');
  });
});

describe('Discrepâncias com só a receita conferida', () => {
  const secao = () =>
    discrepancias({
      grupos: [FORA_DO_ACUMULADO],
      semConferencia: [{ area: 'despesa', faltando: ['tcesc_empenhos'], foraDaFonte: ['tcesc_empenhos'] }],
    });

  it('diz que a despesa não entra, porque o TCE-SC não publica os empenhos do ano', async () => {
    await abrir({ secao: secao(), despesa: despesasForaDaFonte(), empenho: empenhosForaDaFonte() });

    expect(document.body).toHaveTextContent(
      'A despesa de 2025 não entra nesta seção: o TCE-SC não publica os empenhos de 2025.',
    );
  });

  it('os casos da receita continuam', async () => {
    await abrir({ secao: secao(), despesa: despesasForaDaFonte(), empenho: empenhosForaDaFonte() });

    expect(grupoNaTela(FORA_DO_ACUMULADO.rotulo)).toBeInTheDocument();
  });

  // Visto no navegador em 16/11/2026: a seção pedia /api/conferencias, que exige as cinco coletas, e mostrava erro.
  it('"Os totais, para conferir" não aparece, porque a comparação direta pede as duas áreas', async () => {
    await abrir({ secao: secao(), despesa: despesasForaDaFonte(), empenho: empenhosForaDaFonte() });

    expect(screen.queryByRole('heading', { name: 'Os totais, para conferir' })).not.toBeInTheDocument();
  });

  it('no exercício parcial, o aviso de atraso fala só das receitas, sem "empenhos até —"', async () => {
    const parcial = discrepancias({
      parcial: true,
      limites: { mesReceita: 9, dataEmpenho: null },
      semConferencia: [{ area: 'despesa', faltando: ['tcesc_empenhos'], foraDaFonte: [] }],
    });
    await abrir({ secao: parcial, despesa: despesasForaDaFonte(), empenho: empenhosForaDaFonte() });

    expect(document.body).toHaveTextContent('por enquanto, tem receitas até setembro.');
    expect(document.body).not.toHaveTextContent('empenhos até');
  });

  it('a conta do ano diz o motivo na despesa e nos empenhos, sem conta zerada nem o texto do ano em curso', async () => {
    await abrir({ secao: secao(), despesa: despesasForaDaFonte(), empenho: empenhosForaDaFonte() });

    const contas = await screen.findByRole('region', { name: 'A conta do ano' });
    await within(contas).findByText('Receita arrecadada');
    expect(within(contas).getAllByText('O TCE-SC não publica os empenhos de 2025.')).toHaveLength(2);
    expect(contas).not.toHaveTextContent('No ano em curso');
    expect(within(contas).queryByRole('group', { name: 'A conta dos empenhos' })).not.toBeInTheDocument();
  });
});
