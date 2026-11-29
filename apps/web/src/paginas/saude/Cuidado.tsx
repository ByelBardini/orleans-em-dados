// Aba Cuidado do caderno de Saúde: nascimentos, mortalidade infantil, atenção primária, leitos, internações e plano.
// Orleans, a Região de Saúde Carbonífera, SC e o Brasil, cada lugar só onde a fonte publica o agregado; o lugar sem
// dado sai da linha. A mortalidade é dita primeiro em 5 anos, porque em Orleans um óbito muda muito a taxa do ano.
import { saudeCuidadoSchema, type SaudeCuidado, type ValoresDosLugares } from '@orleans-em-dados/contracts';
import { useState } from 'react';
import { useApi } from '../../api';
import { Estado } from '../../components';
import { formatarValor } from '../../educacao';
import { Alternador, BlocoDoCaderno, CabecalhoDoCaderno } from '../../educacao/componentes';
import { numero } from '../../format';
import { AVISO_DE_PRELIMINAR, fraseDaJanela } from '../../saude';
import './Cuidado.css';

type Bloco<K extends keyof SaudeCuidado> = NonNullable<SaudeCuidado[K]>;

const NOMES: [keyof ValoresDosLugares, string][] = [
  ['orleans', 'Orleans'],
  ['regiao', 'Região de Saúde Carbonífera'],
  ['santaCatarina', 'Santa Catarina'],
  ['brasil', 'Brasil'],
];

const emPct = (valor: number | null) => formatarValor(valor, '%', 1);
const porMilNascidos = (valor: number | null) =>
  valor === null ? '—' : `${formatarValor(valor, 'indice', 2)} por mil`;
const contagem = (valor: number | null) => (valor === null ? '—' : numero(valor));
const competencia = (periodo: string) => {
  const [ano, mes] = periodo.split('-');
  return `${mes}/${ano}`;
};

/** Os lugares de um indicador, numa tabela: o lugar sem dado sai da linha, sem virar zero. */
function TabelaDosLugares({
  titulo,
  coluna,
  valores,
  formatar,
}: {
  titulo: string;
  coluna: string;
  valores: ValoresDosLugares;
  formatar: (valor: number | null) => string;
}) {
  const presentes = NOMES.filter(([campo]) => valores[campo] !== null);
  if (!presentes.length) return null;
  return (
    <table className="saude-cuidado-tabela">
      <caption>{titulo}</caption>
      <thead>
        <tr>
          <th scope="col">Lugar</th>
          <th scope="col">{coluna}</th>
        </tr>
      </thead>
      <tbody>
        {presentes.map(([campo, nome]) => (
          <tr key={campo} className={campo === 'orleans' ? 'saude-cuidado-orleans' : undefined}>
            <th scope="row">{nome}</th>
            <td>{formatar(valores[campo])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AvisoDePreliminar({ ano }: { ano: number | string }) {
  return (
    <p className="saude-cuidado-preliminar">
      {ano}: {AVISO_DE_PRELIMINAR}.
    </p>
  );
}

function BlocoDosNascimentos({ bloco }: { bloco: Bloco<'nascimentos'> }) {
  const final = [...bloco.anos].reverse().find((a) => !a.preliminar) ?? bloco.anos.at(-1);
  const recente = bloco.anos.at(-1);
  if (!final) return null;
  const nascidos = final.nascidos.orleans;
  const ano = String(final.ano);
  const absoluto = (valor: number | null) =>
    valor === null || nascidos === null ? '' : `${numero(valor)} de ${numero(nascidos)} nascidos`;
  const indicadores = [
    ['Pré-natal com 7 ou mais consultas', final.consultas7, final.deOrleans.consultas7],
    ['Partos cesáreos', final.cesareas, final.deOrleans.cesareas],
    ['Mães de 10 a 19 anos', final.maesAdolescentes, final.deOrleans.maesAdolescentes],
    ['Nascidos com menos de 2.500 g', final.baixoPeso, final.deOrleans.baixoPeso],
  ] as const;
  return (
    <BlocoDoCaderno
      titulo="Nascimentos"
      fonte={bloco.fonte}
      ano={final.ano}
      nota="Nascidos vivos de mães que moram em cada lugar. O percentual de Orleans vem com o número absoluto ao lado. O ano mais recente sai em separado enquanto o dado é preliminar."
    >
      <p className="saude-cuidado-frase">
        Em {final.ano}, nasceram {contagem(nascidos)} crianças de mães que moram em Orleans.
      </p>
      <div className="saude-cuidado-grade">
        {indicadores.map(([titulo, valores, deOrleans]) => (
          <div key={titulo}>
            <TabelaDosLugares titulo={titulo} coluna={ano} valores={valores} formatar={emPct} />
            <p className="saude-cuidado-absoluto">{absoluto(deOrleans)}</p>
          </div>
        ))}
      </div>
      {recente && recente.preliminar && recente !== final && (
        <p className="saude-cuidado-preliminar">
          {recente.ano}: {contagem(recente.nascidos.orleans)} nascidos até agora em Orleans, {AVISO_DE_PRELIMINAR}.
        </p>
      )}
    </BlocoDoCaderno>
  );
}

const OPCOES_DA_MORTALIDADE = [
  { valor: 'janela', nome: 'Em 5 anos' },
  { valor: 'anos', nome: 'Por ano' },
] as const;

function BlocoDaMortalidade({ bloco }: { bloco: Bloco<'mortalidade'> }) {
  const [visao, setVisao] = useState<'janela' | 'anos'>('janela');
  const { janela } = bloco;
  return (
    <BlocoDoCaderno
      titulo="Mortalidade infantil"
      fonte={bloco.fonte}
      ano={janela ? `${janela.de} a ${janela.ate}` : undefined}
      nota={
        <>
          Óbitos de menores de 1 ano por mil nascidos vivos, pela residência. A taxa de 5 anos soma os óbitos e os
          nascidos do período e divide uma vez.
          {bloco.ibge &&
            ` O IBGE publica a mesma taxa (${porMilNascidos(bloco.ibge.taxa)} em ${bloco.ibge.ano}), feita com os mesmos dados do DATASUS: ${bloco.difereDoIbge ? 'a conta difere, e o caso está em Discrepâncias' : 'a conta bate'}.`}
        </>
      }
    >
      <Alternador rotulo="Período" opcoes={OPCOES_DA_MORTALIDADE} valor={visao} aoMudar={setVisao} />
      {visao === 'janela' ? (
        janela && (
          <>
            <p className="saude-cuidado-frase">{fraseDaJanela(janela)}</p>
            <TabelaDosLugares
              titulo={`Mortalidade infantil, ${janela.de} a ${janela.ate}`}
              coluna={`${janela.de} a ${janela.ate}`}
              valores={bloco.janelaPorLugar}
              formatar={porMilNascidos}
            />
            {janela.preliminar && <AvisoDePreliminar ano={janela.ate} />}
          </>
        )
      ) : (
        <>
          <p className="saude-cuidado-frase">
            Em Orleans nascem poucas centenas de crianças por ano: um óbito a mais ou a menos muda muito a taxa de um
            ano para o outro.
          </p>
          <table className="saude-cuidado-tabela">
            <caption>Mortalidade infantil em Orleans, por ano</caption>
            <thead>
              <tr>
                <th scope="col">Ano</th>
                <th scope="col">Óbitos</th>
                <th scope="col">Nascidos</th>
                <th scope="col">Por mil</th>
              </tr>
            </thead>
            <tbody>
              {bloco.anos.map((a) => (
                <tr key={a.ano}>
                  <th scope="row">
                    {a.ano}
                    {a.preliminar && ' (preliminar)'}
                  </th>
                  <td>{contagem(a.obitos)}</td>
                  <td>{contagem(a.nascidos)}</td>
                  <td>{a.taxa === null ? '—' : formatarValor(a.taxa, 'indice', 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {bloco.anos.some((a) => a.preliminar) && (
            <AvisoDePreliminar
              ano={bloco.anos
                .filter((a) => a.preliminar)
                .map((a) => a.ano)
                .join(' e ')}
            />
          )}
        </>
      )}
    </BlocoDoCaderno>
  );
}

function BlocoDaAps({ bloco }: { bloco: Bloco<'aps'> }) {
  return (
    <BlocoDoCaderno
      titulo="Atenção primária"
      fonte={bloco.fonte}
      ano={competencia(bloco.competencia)}
      nota="A cobertura é a capacidade das equipes (cada equipe de saúde da família atende uma quantidade de pessoas definida pelo Ministério) dividida pela população: por isso passa de 100% quando há mais capacidade que moradores."
    >
      <p className="saude-cuidado-frase">
        Em {competencia(bloco.competencia)}, Orleans tinha {contagem(bloco.esf)} equipes de saúde da família, com
        capacidade para {contagem(bloco.capacidade)} pessoas, para {contagem(bloco.populacao)} moradores: cobertura de{' '}
        {emPct(bloco.cobertura.orleans)}, que passa de 100% porque conta a capacidade.
      </p>
      <TabelaDosLugares
        titulo="Cobertura da atenção primária"
        coluna={competencia(bloco.competencia)}
        valores={bloco.cobertura}
        formatar={emPct}
      />
    </BlocoDoCaderno>
  );
}

function BlocoDosLeitos({ bloco }: { bloco: Bloco<'leitos'> }) {
  return (
    <BlocoDoCaderno titulo="Leitos de internação" fonte={bloco.fonte} ano={competencia(bloco.competencia)}>
      <p className="saude-cuidado-frase">
        Em {competencia(bloco.competencia)}, Orleans tinha {contagem(bloco.existentes.orleans)} leitos de internação,{' '}
        {contagem(bloco.sus.orleans)} deles do SUS.
      </p>
      <div className="saude-cuidado-grade">
        <TabelaDosLugares
          titulo="Leitos existentes"
          coluna={competencia(bloco.competencia)}
          valores={bloco.existentes}
          formatar={contagem}
        />
        <TabelaDosLugares
          titulo="Leitos do SUS"
          coluna={competencia(bloco.competencia)}
          valores={bloco.sus}
          formatar={contagem}
        />
      </div>
    </BlocoDoCaderno>
  );
}

function BlocoDasInternacoes({ bloco }: { bloco: Bloco<'internacoes'> }) {
  const ano = bloco.anos.at(-1);
  if (!ano) return null;
  return (
    <BlocoDoCaderno
      titulo="Internações de residentes"
      fonte={bloco.fonte}
      ano={ano.ano}
      nota="Internações pelo SUS de quem mora em cada lugar, onde quer que tenham sido feitas, pelo ano de processamento. A contagem por local de internação é outra visão e não se soma a esta."
    >
      <p className="saude-cuidado-frase">
        Em {ano.ano}, {contagem(ano.internacoes.orleans)} internações de moradores de Orleans
        {ano.porMilMoradores !== null &&
          `: ${formatarValor(ano.porMilMoradores, 'indice', 1)} por mil moradores (${contagem(ano.populacao)} moradores, IBGE)`}
        .
      </p>
      <TabelaDosLugares
        titulo="Internações de residentes"
        coluna={String(ano.ano)}
        valores={ano.internacoes}
        formatar={contagem}
      />
    </BlocoDoCaderno>
  );
}

function BlocoDoPlano({ bloco }: { bloco: Bloco<'plano'> }) {
  return (
    <BlocoDoCaderno
      titulo="Plano de saúde"
      fonte={bloco.fonte}
      ano={bloco.ano}
      nota="Beneficiários de planos de assistência médica com endereço em Orleans, divididos pelos moradores estimados pelo IBGE no ano. O arquivo da ANS não traz a população."
    >
      <p className="saude-cuidado-frase">
        Em {bloco.ano}, {emPct(bloco.percentual)} dos moradores tinham plano de assistência médica:{' '}
        {contagem(bloco.assistenciaMedica)} de {contagem(bloco.populacao)} moradores (IBGE). Outros{' '}
        {contagem(bloco.odontologico)} tinham plano só odontológico.
      </p>
    </BlocoDoCaderno>
  );
}

function Conteudo({ dados }: { dados: SaudeCuidado }) {
  return (
    <>
      <p className="saude-cuidado-csv">
        <a href="/api/saude/cuidado.csv" className="botao-link">
          Baixar CSV ↓
        </a>
      </p>
      {dados.nascimentos && <BlocoDosNascimentos bloco={dados.nascimentos} />}
      {dados.mortalidade && <BlocoDaMortalidade bloco={dados.mortalidade} />}
      {dados.aps && <BlocoDaAps bloco={dados.aps} />}
      {dados.leitos && <BlocoDosLeitos bloco={dados.leitos} />}
      {dados.internacoes && <BlocoDasInternacoes bloco={dados.internacoes} />}
      {dados.plano && <BlocoDoPlano bloco={dados.plano} />}
    </>
  );
}

export default function CuidadoDaSaude() {
  const { dados, carregando, erro } = useApi('/api/saude/cuidado', saudeCuidadoSchema);
  return (
    <>
      <CabecalhoDoCaderno titulo="Nascimentos, atenção primária e internações" semLegenda>
        Pré-natal, partos, mortalidade infantil, atenção primária, leitos, internações e plano de saúde em Orleans, ao
        lado da Região de Saúde Carbonífera, de Santa Catarina e do Brasil.
      </CabecalhoDoCaderno>
      <Estado carregando={carregando} erro={erro} />
      {dados && !dados.disponivel && <p className="aviso">Os dados desta aba ainda não foram coletados.</p>}
      {dados?.disponivel && <Conteudo dados={dados} />}
    </>
  );
}
