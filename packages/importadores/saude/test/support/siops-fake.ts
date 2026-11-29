import type { ClienteSiops, PedidoDeIndicadores } from '../../src/siops/cliente';
import type { TabelaTabnet } from '../../src/tabnet';

/** Cliente do SIOPS de mentira: devolve o HTML e as tabelas preparados e guarda o que foi pedido. */
export class ClienteSiopsFake implements ClienteSiops {
  anos: number[] = [];
  pedidosDeIndicadores: PedidoDeIndicadores[] = [];
  constructor(
    private html: (ano: number) => string,
    private tabela: (pedido: PedidoDeIndicadores) => TabelaTabnet = () => ({
      cabecalho: [],
      linhas: [],
      filtros: {},
      finaisAte: null,
    }),
  ) {}
  async demonstrativo(ano: number) {
    this.anos.push(ano);
    return this.html(ano);
  }
  async indicadores(pedido: PedidoDeIndicadores) {
    this.pedidosDeIndicadores.push(pedido);
    return this.tabela(pedido);
  }
}
