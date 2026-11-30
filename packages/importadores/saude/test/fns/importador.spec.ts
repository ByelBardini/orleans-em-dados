import { describe, expect, it } from 'vitest';
import { criarImportadorFns } from '../../src/fns/importador';
import { ClienteFnsFake, grupoDoFns, respostaDoFns } from '../support/fns';
import type { RespostaDoFns } from '../../src/fns/cliente';

const consultaCom = (resposta: (ano: number) => RespostaDoFns = respostaDoFns) => {
  const cliente = new ClienteFnsFake(resposta);
  return { cliente, consulta: criarImportadorFns({ cliente }).consultas[0]! };
};

async function rodar(resposta?: (ano: number) => RespostaDoFns, ano = 2024) {
  const { consulta, cliente } = consultaCom(resposta);
  const coleta = await consulta.coletar({ ano });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { cliente, coleta, linhas, validacao: consulta.validar(coleta, linhas) };
}

const valorDe = (linhas: { recorte: string; valor: string | null }[], recorte: string) =>
  linhas.find((l) => l.recorte === recorte)?.valor;

describe('declaração do importador do FNS', () => {
  const importador = criarImportadorFns({ cliente: new ClienteFnsFake() });

  it('a consulta fns_repasses usa o id e a chave do catálogo, com agenda diária', () => {
    expect([importador.id, importador.fonte, importador.agenda]).toEqual(['fns', 'fns', '0 8 * * *']);
    expect(importador.consultas.map((c) => [c.id, c.chave])).toEqual([[900801, 'fns_repasses']]);
  });

  it('a rodada atualiza o ano corrente e o anterior, porque o FNS é caixa', () => {
    expect(importador.anosDaRodada(new Date('2026-11-28T12:00:00.000Z'))).toEqual([2026, 2025]);
  });

  it('o histórico começa em 2018, com os blocos da Portaria 3.992/2017', () => {
    expect(importador.anosDaCarga!(new Date('2026-11-28T12:00:00.000Z'), 20)).toEqual([
      { chave: 'fns_repasses', anos: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026] },
    ]);
  });
});

describe('consulta fns_repasses', () => {
  it('cada bloco e grupo vira bruto, desconto e líquido, em reais exatos', async () => {
    const { linhas, validacao, cliente } = await rodar();

    expect(cliente.anos).toEqual([2024]);
    expect(validacao.erros).toEqual([]);
    expect(linhas.find((l) => l.recorte === 'manutencao:atencao_primaria:liquido')).toEqual({
      idExterno: '4211702:manutencao:atencao_primaria:liquido:repasse_fns:2024',
      periodo: '2024',
      indicador: 'repasse_fns',
      lugar: '4211702',
      recorte: 'manutencao:atencao_primaria:liquido',
      valor: '1000.25',
      percentual: null,
    });
    expect(valorDe(linhas, 'manutencao:mac:desconto')).toBe('100.00');
    expect(valorDe(linhas, 'manutencao:total:bruto')).toBe('1500.50');
    expect(valorDe(linhas, 'estruturacao:atencao_primaria:liquido')).toBe('300.00');
  });

  it('ano sem o bloco de estruturação traz só a manutenção', async () => {
    const soManutencao = () => ({ resultado: [respostaDoFns().resultado[0]!] });

    const { linhas, validacao } = await rodar(soManutencao);

    expect(new Set(linhas.map((l) => l.recorte.split(':')[0]))).toEqual(new Set(['manutencao']));
    expect(validacao.erros).toEqual([]);
  });

  it('desconto zero é zero, não nulo', async () => {
    expect(valorDe((await rodar()).linhas, 'manutencao:atencao_primaria:desconto')).toBe('0.00');
  });

  it('grupo de nome novo entra com o nome em minúsculas e sem acento', async () => {
    const comNovo = () => {
      const r = respostaDoFns();
      r.resultado[1]!.repasses = [grupoDoFns(261, 'CORONAVÍRUS (COVID-19)', 300)];
      return r;
    };

    expect(valorDe((await rodar(comNovo)).linhas, 'estruturacao:coronavirus_covid_19:bruto')).toBe('300.00');
  });

  it('grupos que não fecham com o bloco são erro', async () => {
    const naoFecha = () => {
      const r = respostaDoFns();
      r.resultado[0]!.vlTotal = 1500.51;
      r.resultado[0]!.vlLiquido = 1400.51;
      return r;
    };

    expect((await rodar(naoFecha)).validacao.erros).toEqual([
      'manutencao: a soma dos grupos em bruto (1500.50) difere do bloco (1500.51)',
      'manutencao: a soma dos grupos em liquido (1400.50) difere do bloco (1400.51)',
    ]);
  });

  it('bruto menos desconto diferente do líquido é erro', async () => {
    const errado = () => {
      const r = respostaDoFns();
      r.resultado[1]!.repasses[0]!.vlLiquido = 299.99;
      return r;
    };

    expect((await rodar(errado)).validacao.erros).toContain(
      'estruturacao:atencao_primaria: bruto − desconto (300.00) difere do líquido (299.99)',
    );
  });

  it('ano anterior a 2018 é recusado na coleta, sem pedir à fonte', async () => {
    const { consulta, cliente } = consultaCom();

    await expect(consulta.coletar({ ano: 2017 })).rejects.toThrow(
      'FNS: os blocos de antes de 2018 são outros (Portaria 3.992/2017); pedido 2017',
    );
    expect(cliente.anos).toEqual([]);
  });

  it('bloco de código desconhecido é erro da coleta', async () => {
    const novo = () => {
      const r = respostaDoFns();
      r.resultado[0]!.codigo = 99;
      return r;
    };

    expect((await rodar(novo)).coleta.erros).toContain(
      'FNS: bloco desconhecido 99 ("Manutenção das Ações e Serviços Públicos de Saúde")',
    );
  });

  it('resposta sem a lista de resultado é erro da coleta', async () => {
    expect((await rodar(() => ({}) as RespostaDoFns)).coleta.erros).toEqual(['FNS: resposta sem "resultado"']);
  });
});
