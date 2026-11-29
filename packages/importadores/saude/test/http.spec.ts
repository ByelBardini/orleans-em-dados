import { describe, expect, it } from 'vitest';
import { ClienteHttp } from '../src/http';
import { EsperaFake, falhaHttp, respostaJson, respostaLatin1, TransporteHttpFake } from './support/http';

function preparar(respostas: (Response | Error)[]) {
  const transporte = new TransporteHttpFake(respostas);
  const espera = new EsperaFake();
  return { transporte, espera, cliente: new ClienteHttp('SIOPS', transporte.buscar, espera.esperar) };
}

describe('ClienteHttp', () => {
  it('POST manda o corpo como formulário e lê a resposta em latin1', async () => {
    const { cliente, transporte } = preparar([respostaLatin1('Município de Orleans')]);

    const texto = await cliente.postarFormulario('http://siops.datasus.gov.br/rel_LRF.php', 'cmbAno=2024');

    expect(texto).toBe('Município de Orleans');
    expect(transporte.pedidos).toEqual([
      {
        url: 'http://siops.datasus.gov.br/rel_LRF.php',
        metodo: 'POST',
        corpo: 'cmbAno=2024',
        tipo: 'application/x-www-form-urlencoded',
      },
    ]);
  });

  it('GET de JSON devolve o objeto da resposta', async () => {
    const { cliente } = preparar([respostaJson({ ano: 2024, valor: 1.5 })]);

    expect(await cliente.json('https://consultafns.saude.gov.br/x')).toEqual({ ano: 2024, valor: 1.5 });
  });

  it('503 duas vezes e 200 na terceira é sucesso em 3 tentativas, com espera crescente', async () => {
    const { cliente, transporte, espera } = preparar([falhaHttp(503), falhaHttp(503), respostaLatin1('ok')]);

    expect(await cliente.postarFormulario('http://x/y', 'a=1')).toBe('ok');
    expect(transporte.pedidos).toHaveLength(3);
    expect(espera.pedidos).toEqual([2000, 4000]);
  });

  it('erro de rede é repetido como o 5xx', async () => {
    const { cliente } = preparar([new TypeError('fetch failed'), respostaLatin1('ok')]);

    expect(await cliente.postarFormulario('http://x/y', 'a=1')).toBe('ok');
  });

  it('quatro 503 seguidos falham citando a fonte, o status e a URL sem a consulta', async () => {
    const { cliente, transporte } = preparar([falhaHttp(503), falhaHttp(503), falhaHttp(503), falhaHttp(503)]);

    await expect(cliente.json('https://consultafns.saude.gov.br/recursos?ano=2024')).rejects.toThrow(
      'SIOPS: HTTP 503 em https://consultafns.saude.gov.br/recursos',
    );
    expect(transporte.pedidos).toHaveLength(4);
  });

  it('com seis tentativas, o quinto 503 ainda é repetido, com a espera limitada a 30 s', async () => {
    const transporte = new TransporteHttpFake([
      ...Array(5)
        .fill(0)
        .map(() => falhaHttp(503)),
      respostaJson([]),
    ]);
    const espera = new EsperaFake();
    const cliente = new ClienteHttp('DATASUS', transporte.buscar, espera.esperar, { tentativas: 6 });

    expect(await cliente.json('https://x/y')).toEqual([]);
    expect(espera.pedidos).toEqual([2000, 4000, 8000, 16000, 30000]);
  });

  it('404 é definitivo, sem repetir', async () => {
    const { cliente, transporte } = preparar([falhaHttp(404)]);

    await expect(cliente.json('https://x/y')).rejects.toThrow('SIOPS: HTTP 404');
    expect(transporte.pedidos).toHaveLength(1);
  });

  it('429 é repetido', async () => {
    const { cliente } = preparar([falhaHttp(429), respostaJson([])]);

    expect(await cliente.json('https://x/y')).toEqual([]);
  });
});
