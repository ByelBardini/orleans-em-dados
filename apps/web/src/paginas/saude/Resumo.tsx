// Caderno de Saúde, aba Resumo: o esqueleto da aba, com o cabeçalho do caderno. Os blocos entram com a rota da API.
import { CabecalhoDoCaderno } from '../../educacao/componentes';

export default function ResumoDaSaude() {
  return (
    <CabecalhoDoCaderno titulo="Saúde em Orleans" semLegenda>
      Os números da saúde de Orleans, cada um com a fonte, o ano e o selo da conferência.
    </CabecalhoDoCaderno>
  );
}
