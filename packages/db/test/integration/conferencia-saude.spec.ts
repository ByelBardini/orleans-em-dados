import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { popularCenario } from '../../../importadores/fixtures/src/banco-de-teste';
import { ibgeSaude, siconfiSaude, siopsDemonstrativo } from '../../../importadores/fixtures/src/saude';
import { despesa, siconfiFuncoes, snapshot } from '../../../importadores/fixtures/src/snapshots';
import {
  conferirGastoEducacao,
  conferirGastoSaude,
  conferirIndiceSaude,
  conferirMortalidade,
} from '../../src/conferencia/conferencia.service';
import { pool } from '../../src/index';

beforeEach(() => popularCenario());
afterAll(() => pool.end());

type Valores = [empenhado: number, liquidado: number, pago: number];

const acao = (id: string, numero: string, nome: string, [empenhado, liquidado, pago]: Valores) =>
  despesa(`319:${id}`, '33903000000000', { numero, nome }, 0, empenhado, liquidado, pago);

const DCA_COM_SAUDE = (valores: Valores) => [
  siconfiFuncoes({ contas: { '10 - Saúde': valores.map((v) => v.toFixed(2)) as [string, string, string] } }),
];

describe('conferirIndiceSaude', () => {
  it('SIOPS e Anexo 14 com o mesmo valor e percentual ficam conferidos', async () => {
    await popularCenario({ saude: {} });

    expect(await conferirIndiceSaude(2025)).toEqual({
      ano: 2025,
      estado: 'conferido',
      siops: { valor: 10500000, percentual: 21 },
      siconfi: { valor: 10500000, percentual: 21 },
      diferenca: { valor: 0, percentual: 0 },
    });
  });

  it('valor diferente nas duas fontes é diferença, com os dois valores', async () => {
    await popularCenario({
      saude: { siconfi_saude: [siconfiSaude({ indice: { valor: '10499999.99', percentual: '21.00' } })] },
    });

    expect(await conferirIndiceSaude(2025)).toMatchObject({
      estado: 'diferenca',
      siconfi: { valor: 10499999.99 },
      diferenca: { valor: 0.01, percentual: 0 },
    });
  });

  it('sem o Anexo 14 do ano fica sem_siconfi', async () => {
    await popularCenario({ saude: { siconfi_saude: null, siops_demonstrativo: [siopsDemonstrativo({ ano: 2025 })] } });

    expect((await conferirIndiceSaude(2025)).estado).toBe('sem_siconfi');
  });

  it('sem coleta nenhuma fica sem_siops', async () => {
    expect((await conferirIndiceSaude(2025)).estado).toBe('sem_siops');
  });
});

describe('conferirGastoSaude', () => {
  it('soma das ações do FMS igual à função 10 nas três etapas fica conferida', async () => {
    await popularCenario({
      siconfiFuncoes: DCA_COM_SAUDE([1000, 900, 800]),
      despesas: snapshot(57170, [
        acao('1', '2010', 'Manutenção da Secretaria de Saúde', [600, 500, 400]),
        acao('2', '2011', 'Manutenção do Bloco de Atenção Básica', [400, 400, 400]),
      ]),
    });

    expect(await conferirGastoSaude(2025)).toMatchObject({
      estado: 'conferido',
      etapas: [
        { dca: 1000, betha: 1000 },
        { dca: 900, betha: 900 },
        { dca: 800, betha: 800 },
      ],
    });
  });

  it('ação de saúde com número novo e o mesmo nome entra na soma', async () => {
    await popularCenario({
      siconfiFuncoes: DCA_COM_SAUDE([1000, 1000, 1000]),
      despesas: snapshot(57170, [
        acao('1', '2010', 'Manutenção da Secretaria de Saúde', [600, 600, 600]),
        acao('2', '2999', 'Manutenção da Secretaria de Saúde', [400, 400, 400]),
      ]),
    });

    expect((await conferirGastoSaude(2025)).estado).toBe('conferido');
  });

  it('ação de outro nome no FMS fica fora da soma', async () => {
    await popularCenario({
      siconfiFuncoes: DCA_COM_SAUDE([1000, 1000, 1000]),
      despesas: snapshot(57170, [
        acao('1', '2010', 'Manutenção da Secretaria de Saúde', [1000, 1000, 1000]),
        acao('2', '2050', 'Manutenção do Conselho Municipal', [50, 50, 50]),
      ]),
    });

    expect((await conferirGastoSaude(2025)).estado).toBe('conferido');
  });

  it('coleta da Betha sem nenhuma ação de saúde compara com zero', async () => {
    await popularCenario({ siconfiFuncoes: DCA_COM_SAUDE([1000, 1000, 1000]) });

    const resultado = await conferirGastoSaude(2025);

    if (resultado.estado !== 'diferenca') throw new Error('esperava diferença');
    expect(resultado.etapas[0]).toMatchObject({ dca: 1000, betha: 0 });
  });

  it('a função 12 continua conferida como antes', async () => {
    await popularCenario({
      despesas: snapshot(57170, [
        despesa(
          '728:1',
          '33903000000000',
          { numero: '54', nome: 'Manutenção do Ensino Fundamental' },
          0,
          53000,
          53000,
          53000,
        ),
      ]),
    });

    expect((await conferirGastoEducacao(2025)).estado).toBe('conferido');
  });
});

describe('conferirMortalidade', () => {
  it('óbitos ÷ nascidos dos lotes do DATASUS igual à taxa do IBGE fica igual', async () => {
    await popularCenario({ saude: {} });

    expect(await conferirMortalidade(2024)).toEqual({
      ano: 2024,
      estado: 'igual',
      taxa: 14.71,
      ibge: 14.71,
      diferenca: 0,
    });
  });

  it('taxa do IBGE longe da conta fica em diferença', async () => {
    await popularCenario({ saude: { ibge_saude: [ibgeSaude({ taxas: { 2024: '15.00' } })] } });

    expect(await conferirMortalidade(2024)).toMatchObject({
      estado: 'diferenca',
      taxa: 14.71,
      ibge: 15,
      diferenca: 0.29,
    });
  });

  it('sem a coleta do IBGE fica sem_ibge', async () => {
    await popularCenario({ saude: { ibge_saude: null } });

    expect((await conferirMortalidade(2024)).estado).toBe('sem_ibge');
  });
});
