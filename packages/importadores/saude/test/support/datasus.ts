// O DATASUS de mentira: o formulário (`.def`) e as tabelas do TabNet, com números fictícios no formato real.
import type { ClienteDatasus } from '../../src/datasus/cliente';
import type { CampoTabnet, TabelaTabnet } from '../../src/tabnet';

/** O formulário do TabNet: os arquivos (um por ano ou por mês) e os filtros `S…`. */
export function formularioTabnet({
  arquivos,
  filtros = ['SMunicípio', 'SRegião_de_Saúde_(CIR)', 'STipo_de_parto'],
}: {
  arquivos: [valor: string, rotulo: string][];
  filtros?: string[];
}) {
  const opcoes = arquivos.map(([valor, rotulo]) => `    <OPTION VALUE="${valor}">${rotulo}`).join('\n');
  const selects = filtros
    .map(
      (f) =>
        `  <SELECT NAME="${f}" SIZE=4 MULTIPLE>\n  <OPTION VALUE="TODAS_AS_CATEGORIAS__" SELECTED >Todas as categorias\n  </SELECT>`,
    )
    .join('\n');
  return `<HTML><FORM METHOD=POST>\n  <SELECT NAME="Arquivos" ID="A" SIZE=4 MULTIPLE>\n${opcoes}\n  </SELECT>\n${selects}\n</FORM></HTML>`;
}

export type PedidoAoDatasus = { def: string; campos: readonly CampoTabnet[] };

/** Responde o formulário de cada `.def` e a tabela de cada pedido, e guarda os pedidos. */
export class ClienteDatasusFake implements ClienteDatasus {
  pedidos: PedidoAoDatasus[] = [];
  constructor(
    private formularios: Record<string, string>,
    private tabela: (pedido: PedidoAoDatasus) => TabelaTabnet,
  ) {}
  async formulario(def: string) {
    const html = this.formularios[def];
    if (!html) throw new Error(`sem formulário preparado para ${def}`);
    return html;
  }
  async consultar(def: string, campos: readonly CampoTabnet[]) {
    const pedido = { def, campos };
    this.pedidos.push(pedido);
    return this.tabela(pedido);
  }
}

export const campo = (pedido: PedidoAoDatasus, nome: string) => pedido.campos.find(([n]) => n === nome)?.[1];
export const filtroDoPedido = (pedido: PedidoAoDatasus) =>
  pedido.campos.find(([n, v]) => n.startsWith('S') && v !== 'TODAS_AS_CATEGORIAS__') ?? null;

/** Tabela no formato que `lerTabnet` devolve: linhas por ano, colunas por categoria e a de total. */
export const tabelaDeAnos = (
  categorias: string[],
  linhas: [ano: string, ...valores: (string | null)[]][],
  { filtros = {}, finaisAte = 2024 as number | null } = {},
): TabelaTabnet => ({
  cabecalho: ['Ano', ...categorias, 'Total'],
  linhas: linhas.map(([rotulo, ...valores]) => ({ rotulo, valores })),
  filtros,
  finaisAte,
});
