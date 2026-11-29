// Caderno de Saúde, aba Cuidado: o esqueleto da aba, com o cabeçalho do caderno. Os blocos entram com a rota da API.
import { CabecalhoDoCaderno } from '../../educacao/componentes';

export default function CuidadoDaSaude() {
  return (
    <CabecalhoDoCaderno titulo="Saúde em Orleans" semLegenda>
      Os números da saúde de Orleans, cada um com a fonte, o ano e o selo da conferência.
    </CabecalhoDoCaderno>
  );
}
