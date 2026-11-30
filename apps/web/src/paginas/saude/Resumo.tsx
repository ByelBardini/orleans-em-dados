// O Resumo do caderno de Saúde (`/saude`): a manchete do mínimo da LC 141 (a resposta, o percentual e as colunas de
// cada ano) e, ao lado, as outras perguntas em lista, cada uma com o número, o selo, o ano no corpo, a figura e o link
// para a aba. A pergunta sem dado some.
import { saudeResumoSchema, type SaudeResumo } from '@orleans-em-dados/contracts';
import { useId, type ReactNode } from 'react';
import { useApi } from '../../api';
import { Estado } from '../../components';
import { formatarMeta, formatarValor } from '../../educacao';
import { BarrasPorAno, CabecalhoDoCaderno } from '../../educacao/componentes';
import { moeda, numero } from '../../format';
import { AVISO_DE_PRELIMINAR, respostaDoMinimo } from '../../saude';
import { LinhaPequena, PontosDosLugares } from '../../saude/componentes';
import { Selo } from '../../selo';
import {
  SELO_CONFERIDO_COM_A_BETHA,
  SELO_CONFERIDO_COM_O_SICONFI,
  SELO_FONTE_UNICA,
  type DadosDoSelo,
} from '../../selos';
import './Resumo.css';

const ABAS = {
  dinheiro: { caminho: '/saude/dinheiro', nome: 'Dinheiro' },
  cuidado: { caminho: '/saude/cuidado', nome: 'Cuidado' },
};

const emPct = (valor: number) => formatarValor(valor, '%', 1);
const porMil = (valor: number) => formatarValor(valor, 'indice', 2);

const competencia = (periodo: string) => {
  const [ano, mes] = periodo.split('-');
  return `${mes}/${ano}`;
};

function Manchete({ minimo }: { minimo: NonNullable<SaudeResumo['minimo']> }) {
  const id = useId();
  const percentual = formatarMeta(minimo.percentual, '%');
  return (
    <article className="saude-resumo-manchete" aria-labelledby={id}>
      <div className="saude-resumo-cabeca">
        <span className="saude-resumo-rotulo">O mínimo da lei · {minimo.ano}</span>
        <Selo selo={minimo.conferencia === 'conferido' ? SELO_CONFERIDO_COM_O_SICONFI : SELO_FONTE_UNICA} />
      </div>
      <h2 id={id}>A Prefeitura cumpre o mínimo da saúde?</h2>
      <div className="saude-resumo-resposta">
        <span className="saude-resumo-sim">{respostaDoMinimo(minimo.percentual, minimo.minimo)}</span>
        <div>
          <p className="saude-resumo-numero">{percentual}</p>
          <p className="saude-resumo-frase">
            Aplicou {percentual} da receita de impostos em {minimo.ano}. A LC 141 manda aplicar pelo menos{' '}
            {minimo.minimo}%.
          </p>
        </div>
      </div>
      <BarrasPorAno
        barras={minimo.serie.map((a) => ({ ano: a.ano, valor: a.percentual }))}
        unidade="%"
        casas={1}
        minimo={{ valor: minimo.minimo, rotulo: 'Mínimo da LC 141' }}
        descricao="Percentual da receita de impostos aplicado em saúde, por ano"
      />
      <p className="saude-resumo-pe">
        Fonte: SIOPS, demonstrativo da LC 141. <a href={ABAS.dinheiro.caminho}>Ver {ABAS.dinheiro.nome} →</a>
      </p>
    </article>
  );
}

function Pergunta({
  pergunta,
  aba,
  selo,
  numeroPrincipal,
  complemento,
  figura,
  children,
}: {
  pergunta: string;
  aba: keyof typeof ABAS;
  selo: DadosDoSelo;
  numeroPrincipal: string;
  complemento?: string;
  figura?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const { caminho, nome } = ABAS[aba];
  return (
    <article className="saude-resumo-item" aria-labelledby={id}>
      <div className="saude-resumo-cabeca">
        <h2 id={id}>{pergunta}</h2>
        <Selo selo={selo} />
      </div>
      <p className="saude-resumo-numero-item">
        {numeroPrincipal}
        {complemento && <span> {complemento}</span>}
      </p>
      {figura}
      <p className="saude-resumo-frase">{children}</p>
      <p className="saude-resumo-pe">
        <a href={caminho}>Ver {nome} →</a>
      </p>
    </article>
  );
}

function Perguntas({ dados }: { dados: SaudeResumo }) {
  const { gasto, deOndeVem, preNatal, mortalidade, aps } = dados;
  const primeiroGasto = gasto?.serie.find((a) => a.porMorador !== null);
  return (
    <div className="saude-resumo-lista">
      {gasto && (
        <Pergunta
          pergunta="Quanto gasta por morador?"
          aba="dinheiro"
          selo={gasto.conferencia === 'conferido' ? SELO_CONFERIDO_COM_A_BETHA : SELO_FONTE_UNICA}
          numeroPrincipal={gasto.porMorador === null ? moeda(gasto.liquidado) : moeda(gasto.porMorador)}
          figura={
            <LinhaPequena
              pontos={gasto.serie.map((a) => ({ ano: a.ano, valor: a.porMorador }))}
              formatar={moeda}
              descricao="Gasto com saúde por morador, por ano, em valores do ano"
            />
          }
        >
          {gasto.porMorador === null
            ? `Gasto com saúde em ${gasto.ano}.`
            : `Por morador em ${gasto.ano}, de ${moeda(gasto.liquidado)} gastos com saúde (função 10, liquidado).`}
          {primeiroGasto &&
            primeiroGasto.ano !== gasto.ano &&
            primeiroGasto.porMorador !== null &&
            ` Era ${moeda(primeiroGasto.porMorador)} em ${primeiroGasto.ano}, em valores do ano, sem correção.`}
        </Pergunta>
      )}
      {deOndeVem && deOndeVem.percentualProprio !== null && (
        <Pergunta
          pergunta="De onde vem o dinheiro?"
          aba="dinheiro"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={emPct(deOndeVem.percentualProprio)}
          complemento="recursos próprios"
          figura={
            <div className="saude-resumo-origem">
              <div
                className="saude-resumo-barra"
                role="img"
                aria-label={`Prefeitura ${emPct(deOndeVem.percentualProprio)}, SUS e outras fontes ${emPct(100 - deOndeVem.percentualProprio)}`}
              >
                <span className="saude-resumo-proprios" style={{ width: `${deOndeVem.percentualProprio}%` }} />
                <span className="saude-resumo-outros" />
              </div>
              <p className="saude-resumo-legenda" aria-hidden="true">
                <span className="orleans">Prefeitura {emPct(deOndeVem.percentualProprio)} </span>
                <span>SUS e outras fontes {emPct(100 - deOndeVem.percentualProprio)}</span>
              </p>
            </div>
          }
        >
          Da despesa total com saúde em {deOndeVem.ano}, {moeda(deOndeVem.despesaTotal)}, a parte paga com recursos
          próprios da Prefeitura. O resto veio de transferências do SUS e de outras fontes.
        </Pergunta>
      )}
      {preNatal && (
        <Pergunta
          pergunta="As gestantes fazem o pré-natal?"
          aba="cuidado"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={emPct(preNatal.percentual)}
          complemento="com 7 ou mais consultas"
          figura={
            <PontosDosLugares
              valores={preNatal.lugares}
              formatar={emPct}
              descricao={`Pré-natal com 7 ou mais consultas em ${preNatal.ano}`}
            />
          }
        >
          Dos nascidos de mães de Orleans em {preNatal.ano}, a parte com 7 ou mais consultas de pré-natal
          {preNatal.consultas7 !== null && preNatal.nascidos !== null
            ? `: ${numero(preNatal.consultas7)} de ${numero(preNatal.nascidos)}`
            : ''}
          .
        </Pergunta>
      )}
      {mortalidade && (
        <Pergunta
          pergunta="Mortalidade infantil"
          aba="cuidado"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={porMil(mortalidade.taxa)}
          complemento="por mil nascidos"
          figura={
            <PontosDosLugares
              valores={mortalidade.lugares}
              formatar={porMil}
              descricao={`Mortalidade infantil por mil nascidos, de ${mortalidade.de} a ${mortalidade.ate}`}
            />
          }
        >
          Óbitos de menores de 1 ano por mil nascidos, entre {mortalidade.de} e {mortalidade.ate}:{' '}
          {numero(mortalidade.obitos)} em {numero(mortalidade.nascidos)} nascidos.
          {mortalidade.preliminar && ` ${mortalidade.ate}: ${AVISO_DE_PRELIMINAR}.`}
        </Pergunta>
      )}
      {aps && (
        <Pergunta
          pergunta="Quanto a atenção primária cobre?"
          aba="cuidado"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={emPct(aps.cobertura)}
          complemento={aps.esf === null ? undefined : `${numero(aps.esf)} equipes de saúde da família`}
          figura={
            <PontosDosLugares
              valores={aps.lugares}
              formatar={emPct}
              descricao={`Cobertura da atenção primária em ${competencia(aps.competencia)}`}
            />
          }
        >
          Cobertura em {competencia(aps.competencia)}. Passa de 100% porque conta a capacidade das equipes, não as
          pessoas atendidas.
        </Pergunta>
      )}
    </div>
  );
}

export default function ResumoDaSaude() {
  const { dados, carregando, erro } = useApi('/api/saude/resumo', saudeResumoSchema);
  return (
    <>
      <CabecalhoDoCaderno titulo="Saúde em Orleans" semLegenda>
        Se a Prefeitura aplica o mínimo que a lei manda, quanto gasta, de onde vem o dinheiro e o que isso significa no
        cuidado: pré-natal, mortalidade infantil e atenção primária. Cada número diz o ano e a fonte.
      </CabecalhoDoCaderno>
      <Estado carregando={carregando} erro={erro} />
      {dados && !dados.disponivel && <p className="aviso">Os dados da saúde ainda não foram coletados.</p>}
      {dados?.disponivel && (
        <div className="saude-resumo">
          {dados.minimo && <Manchete minimo={dados.minimo} />}
          <Perguntas dados={dados} />
        </div>
      )}
    </>
  );
}
