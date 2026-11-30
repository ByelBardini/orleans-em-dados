import { describe, expect, it } from 'vitest';
import { SiopsClienteHttp } from '../../src/siops/cliente';
import { EsperaFake, respostaLatin1, TransporteHttpFake } from '../support/http';
import { paginaTabnet } from '../support/tabnet';

describe('SiopsClienteHttp', () => {
  it('o demonstrativo é um POST do 6º bimestre de Orleans no exercício', async () => {
    const transporte = new TransporteHttpFake([respostaLatin1('<html>Exerc&iacute;cio</html>')]);
    const cliente = new SiopsClienteHttp(transporte.buscar, new EsperaFake().esperar);

    const html = await cliente.demonstrativo(2024);

    expect(html).toBe('<html>Exerc&iacute;cio</html>');
    expect(transporte.pedidos[0]).toMatchObject({
      url: 'http://siops.datasus.gov.br/rel_LRF.php',
      metodo: 'POST',
      corpo: 'cmbAno=2024&cmbUF=42&cmbPeriodo=2&cmbMunicipio%5B%5D=421170',
    });
  });

  it('os indicadores vão para o TabNet do SIOPS e voltam como tabela', async () => {
    const pagina = paginaTabnet({ cabecalho: ['Ano', '2.1 D.Total Sa&uacute;de/Hab'], linhas: [['2024', '1.000,50']] });
    const transporte = new TransporteHttpFake([respostaLatin1(pagina)]);
    const cliente = new SiopsClienteHttp(transporte.buscar, new EsperaFake().esperar);

    const tabela = await cliente.indicadores([['Linha', 'Ano']]);

    expect(transporte.pedidos[0]!.url).toBe(
      'http://siops-asp.datasus.gov.br/CGI/tabcgi.exe?SIOPS/serhist/municipio/mIndicadores.def',
    );
    expect(tabela.linhas).toEqual([{ rotulo: '2024', valores: ['1000.50'] }]);
  });
});
