import type { ConsultaImportada } from '@orleans-em-dados/importador-nucleo';
import { describe, expect, it } from 'vitest';
import { criarImportadorDatasus } from '../../src/datasus/importador';
import type { LinhaDeValor } from '../../src/linhas';
import type { TabelaTabnet } from '../../src/tabnet';
import { campo, ClienteDatasusFake, filtroDoPedido, formularioTabnet, type PedidoAoDatasus } from '../support/datasus';

const FORMULARIOS = {
  'cnes/cnv/equipesc': formularioTabnet({
    arquivos: [
      ['epsc2509.dbf', 'Set/2025'],
      ['epsc2412.dbf', 'Dez/2024'],
    ],
  }),
};

const FILTROS: Record<string, Record<string, string>> = {
  '176': { Município: '421170 ORLEANS' },
  '15': { 'Região de Saúde (CIR)': '42015 Carbonífera' },
};

const resposta = (pedido: PedidoAoDatasus): TabelaTabnet => ({
  cabecalho: ['Ano/mês compet.', '70 ESF - EQUIPE DE SAUDE DA FAMILIA', '71 ESB - EQUIPE DE SAUDE BUCAL', 'Total'],
  linhas: [
    { rotulo: '2024/Dez', valores: ['8', '7', '15'] },
    { rotulo: '2025/Set', valores: ['9', '8', '17'] },
  ],
  filtros: FILTROS[filtroDoPedido(pedido)?.[1] ?? ''] ?? {},
  finaisAte: null,
});

async function rodar(tabela = resposta) {
  const cliente = new ClienteDatasusFake(FORMULARIOS, tabela);
  const consulta = criarImportadorDatasus({ cliente }).consultas.find(
    (c) => c.chave === 'cnes_equipes',
  )! as ConsultaImportada<LinhaDeValor>;
  const coleta = await consulta.coletar({ ano: 2026 });
  const linhas = coleta.registros.map((r) => consulta.normalizar(r));
  return { cliente, consulta, linhas, validacao: consulta.validar(coleta, linhas) };
}

describe('consulta cnes_equipes', () => {
  it('usa o id e a chave do catálogo, com o tipo da equipe na coluna', async () => {
    const { consulta, cliente } = await rodar();

    expect([consulta.id, consulta.chave]).toEqual([900704, 'cnes_equipes']);
    expect(campo(cliente.pedidos[0]!, 'Coluna')).toBe('Tipo_da_Equipe');
  });

  it('grava as equipes por tipo e o total, por competência', async () => {
    const { linhas, validacao } = await rodar();

    expect(validacao.erros).toEqual([]);
    expect(
      linhas
        .filter((l) => l.lugar === '4211702' && l.periodo === '2025-09')
        .map((l) => [l.recorte, l.valor, l.unidade]),
    ).toEqual([
      ['tipo:70_esf_equipe_de_saude_da_familia', '9', 'equipes'],
      ['tipo:71_esb_equipe_de_saude_bucal', '8', 'equipes'],
      ['', '17', 'equipes'],
    ]);
  });

  it('tipos que não fecham com o total são erro da validação', async () => {
    const naoFecha = (pedido: PedidoAoDatasus) => ({
      ...resposta(pedido),
      linhas: [{ rotulo: '2025/Set', valores: ['9', '8', '18'] }],
    });

    const { validacao } = await rodar(naoFecha);

    expect(validacao.erros).toContain('4211702, 2025-09: as partes de tipo somam 17; o total é 18');
  });
});
