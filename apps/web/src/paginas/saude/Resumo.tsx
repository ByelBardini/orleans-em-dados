// O Resumo do caderno de Saúde (`/saude`): as perguntas principais em cartões, cada número com o ano no corpo, o selo
// e o link para a aba. O cartão sem dado some.
import { saudeResumoSchema, type SaudeResumo } from '@orleans-em-dados/contracts';
import { useId, type ReactNode } from 'react';
import { useApi } from '../../api';
import { Estado } from '../../components';
import { formatarMeta, formatarValor } from '../../educacao';
import { CabecalhoDoCaderno } from '../../educacao/componentes';
import { moeda, numero } from '../../format';
import { AVISO_DE_PRELIMINAR } from '../../saude';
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

function Cartao({
  pergunta,
  aba,
  selo,
  numeroPrincipal,
  children,
}: {
  pergunta: string;
  aba: keyof typeof ABAS;
  selo: DadosDoSelo;
  numeroPrincipal: string;
  children: ReactNode;
}) {
  const id = useId();
  const { caminho, nome } = ABAS[aba];
  return (
    <article className="saude-resumo-cartao" aria-labelledby={id}>
      <div className="saude-resumo-pergunta">
        <h2 id={id}>{pergunta}</h2>
        <Selo selo={selo} />
      </div>
      <p className="saude-resumo-numero">{numeroPrincipal}</p>
      <p className="saude-resumo-frase">{children}</p>
      <p className="saude-resumo-pe">
        <a href={caminho}>Ver {nome} →</a>
      </p>
    </article>
  );
}

const competencia = (periodo: string) => {
  const [ano, mes] = periodo.split('-');
  return `${mes}/${ano}`;
};

function Cartoes({ dados }: { dados: SaudeResumo }) {
  const { minimo, gasto, deOndeVem, preNatal, mortalidade, aps } = dados;
  return (
    <div className="saude-resumo-cartoes">
      {minimo && (
        <Cartao
          pergunta="A Prefeitura cumpre o mínimo da saúde?"
          aba="dinheiro"
          selo={minimo.conferencia === 'conferido' ? SELO_CONFERIDO_COM_O_SICONFI : SELO_FONTE_UNICA}
          numeroPrincipal={formatarMeta(minimo.percentual, '%')}
        >
          Aplicou {formatarMeta(minimo.percentual, '%')} da receita de impostos em {minimo.ano}; a LC 141 manda aplicar
          pelo menos {minimo.minimo}%.
        </Cartao>
      )}
      {gasto && (
        <Cartao
          pergunta="Quanto gasta por morador?"
          aba="dinheiro"
          selo={gasto.conferencia === 'conferido' ? SELO_CONFERIDO_COM_A_BETHA : SELO_FONTE_UNICA}
          numeroPrincipal={gasto.porMorador === null ? moeda(gasto.liquidado) : moeda(gasto.porMorador)}
        >
          {gasto.porMorador === null
            ? `Gasto com saúde em ${gasto.ano}.`
            : `Por morador em ${gasto.ano}, de ${moeda(gasto.liquidado)} gastos com saúde (função 10, liquidado).`}
        </Cartao>
      )}
      {deOndeVem && (
        <Cartao
          pergunta="De onde vem o dinheiro?"
          aba="dinheiro"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={formatarValor(deOndeVem.percentualProprio, '%', 1)}
        >
          Da despesa total com saúde em {deOndeVem.ano}, {moeda(deOndeVem.despesaTotal)}, a parte paga com recursos
          próprios da Prefeitura. O resto veio de transferências do SUS e de outras fontes.
        </Cartao>
      )}
      {preNatal && (
        <Cartao
          pergunta="As gestantes fazem o pré-natal?"
          aba="cuidado"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={formatarValor(preNatal.percentual, '%', 1)}
        >
          Dos nascidos de mães de Orleans em {preNatal.ano}, a parte com 7 ou mais consultas de pré-natal
          {preNatal.consultas7 !== null && preNatal.nascidos !== null
            ? `: ${numero(preNatal.consultas7)} de ${numero(preNatal.nascidos)}`
            : ''}
          .
        </Cartao>
      )}
      {mortalidade && (
        <Cartao
          pergunta="Mortalidade infantil"
          aba="cuidado"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={`${formatarValor(mortalidade.taxa, 'indice', 2)} por mil`}
        >
          Óbitos de menores de 1 ano por mil nascidos, entre {mortalidade.de} e {mortalidade.ate}:{' '}
          {numero(mortalidade.obitos)} em {numero(mortalidade.nascidos)} nascidos.
          {mortalidade.preliminar && ` ${mortalidade.ate}: ${AVISO_DE_PRELIMINAR}.`}
        </Cartao>
      )}
      {aps && (
        <Cartao
          pergunta="Quanto a atenção primária cobre?"
          aba="cuidado"
          selo={SELO_FONTE_UNICA}
          numeroPrincipal={formatarValor(aps.cobertura, '%', 1)}
        >
          Cobertura em {competencia(aps.competencia)}
          {aps.esf !== null && `, com ${numero(aps.esf)} equipes de saúde da família`}. Passa de 100% porque conta a
          capacidade das equipes, não as pessoas atendidas.
        </Cartao>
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
      {dados?.disponivel && <Cartoes dados={dados} />}
    </>
  );
}
