import { describe, expect, it } from 'vitest';
import { DatasusClienteHttp } from '../../src/datasus/cliente';
import { EsperaFake, respostaLatin1, TransporteHttpFake } from '../support/http';

const recusa = () =>
  new TypeError('fetch failed', {
    cause: Object.assign(new Error('Connect Timeout Error'), { code: 'UND_ERR_CONNECT_TIMEOUT' }),
  });

describe('DatasusClienteHttp', () => {
  // Regressão: o TabNet recusa conexão em rajadas e 6 tentativas não bastaram (carga do DATASUS em 29/11/2026).
  it('nove recusas de conexão seguidas e a décima responde: o formulário chega', async () => {
    const transporte = new TransporteHttpFake([...Array.from({ length: 9 }, recusa), respostaLatin1('<FORM>')]);
    const cliente = new DatasusClienteHttp(transporte.buscar, new EsperaFake().esperar);

    expect(await cliente.formulario('sinasc/cnv/nvsc')).toBe('<FORM>');
    expect(transporte.pedidos).toHaveLength(10);
  });
});
