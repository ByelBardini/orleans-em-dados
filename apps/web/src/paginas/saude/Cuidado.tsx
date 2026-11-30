// Aba Cuidado do caderno de Saúde, proposta A de `docs/screens/saude/`: a faixa de números no topo, cada um levando à
// sua seção, e os blocos de nascimentos, mortalidade infantil, atenção primária, leitos, internações e plano. Orleans,
// a Região de Saúde Carbonífera, SC e o Brasil, cada lugar só onde a fonte publica o agregado; o lugar sem dado sai.
// A mortalidade é dita primeiro em 5 anos, porque em Orleans um óbito muda muito a taxa do ano.
import { saudeCuidadoSchema, type SaudeCuidado, type ValoresDosLugares } from '@orleans-em-dados/contracts';
import { useId, useState } from 'react';
import { useApi } from '../../api';
import { Estado } from '../../components';
import { formatarValor, LUGARES_DA_SAUDE } from '../../educacao';
import { Alternador, BarrasPorAno, BlocoDoCaderno, CabecalhoDoCaderno, SerieDoIdeb } from '../../educacao/componentes';
import { numero } from '../../format';
import { AVISO_DE_PRELIMINAR, escalaJusta, fraseDaJanela, lugaresPresentes } from '../../saude';
import './Cuidado.css';

type Bloco<K extends keyof SaudeCuidado> = NonNullable<SaudeCuidado[K]>;
type AnoDosNascimentos = Bloco<'nascimentos'>['anos'][number];

const emPct = (valor: number | null) => formatarValor(valor, '%', 1);
const porMil = (valor: number | null) => formatarValor(valor, 'indice', 2);
const contagem = (valor: number | null) => (valor === null ? '—' : numero(valor));
const competencia = (periodo: string) => {
  const [ano, mes] = periodo.split('-');
  return `${mes}/${ano}`;
};
const ultimoFinal = (anos: readonly AnoDosNascimentos[]) => [...anos].reverse().find((a) => !a.preliminar);
const anoEmCurso = (ano: number) => ano >= new Date().getFullYear();

const ID = {
  nascimentos: 'nascimentos',
  mortalidade: 'mortalidade',
  aps: 'atencao-primaria',
  leitos: 'leitos',
  internacoes: 'internacoes',
  plano: 'plano',
};

type Destaque = { id: string; rotulo: string; numero: string; detalhe: string };

function destaques(dados: SaudeCuidado): Destaque[] {
  const itens: Destaque[] = [];
  const final = dados.nascimentos && ultimoFinal(dados.nascimentos.anos);
  if (final) {
    itens.push(
      {
        id: ID.nascimentos,
        rotulo: `Nascidos · ${final.ano}`,
        numero: contagem(final.nascidos.orleans),
        detalhe: 'de mães de Orleans',
      },
      {
        id: ID.nascimentos,
        rotulo: `Pré-natal · ${final.ano}`,
        numero: emPct(final.consultas7.orleans),
        detalhe: '7 ou mais consultas',
      },
    );
  }
  const janela = dados.mortalidade?.janela;
  if (janela && janela.taxa !== null) {
    itens.push({
      id: ID.mortalidade,
      rotulo: `Mortalidade · ${janela.de} a ${janela.ate}`,
      numero: porMil(janela.taxa),
      detalhe: 'por mil nascidos',
    });
  }
  if (dados.aps) {
    itens.push({
      id: ID.aps,
      rotulo: `Atenção primária · ${competencia(dados.aps.competencia)}`,
      numero: emPct(dados.aps.cobertura.orleans),
      detalhe: 'de cobertura',
    });
  }
  if (dados.leitos) {
    itens.push({
      id: ID.leitos,
      rotulo: `Leitos · ${competencia(dados.leitos.competencia)}`,
      numero: contagem(dados.leitos.existentes.orleans),
      detalhe: `${contagem(dados.leitos.sus.orleans)} do SUS`,
    });
  }
  const internacoes = dados.internacoes && fechadoOuUltimo(dados.internacoes.anos);
  if (internacoes) {
    itens.push({
      id: ID.internacoes,
      rotulo: `Internações · ${internacoes.ano}`,
      numero: contagem(internacoes.internacoes.orleans),
      detalhe:
        internacoes.porMilMoradores === null
          ? 'de moradores de Orleans'
          : `${formatarValor(internacoes.porMilMoradores, 'indice', 1)} por mil moradores`,
    });
  }
  if (dados.plano) {
    itens.push({
      id: ID.plano,
      rotulo: `Plano de saúde · ${dados.plano.ano}`,
      numero: emPct(dados.plano.percentual),
      detalhe: 'dos moradores',
    });
  }
  return itens;
}

function FaixaDeNumeros({ itens }: { itens: readonly Destaque[] }) {
  if (!itens.length) return null;
  return (
    <nav className="saude-cuidado-faixa" aria-label="Números do Cuidado">
      {itens.map((item) => (
        <a key={item.rotulo} href={`#${item.id}`}>
          <span className="saude-cuidado-faixa-rotulo">{item.rotulo}</span>{' '}
          <span className="saude-cuidado-faixa-numero">{item.numero}</span>{' '}
          <span className="saude-cuidado-faixa-detalhe">{item.detalhe}</span>
        </a>
      ))}
    </nav>
  );
}

/** Os lugares com dado em barras, cada um com o nome e o valor escritos. Orleans em vermelho e negrito. */
function BarrasDosLugares({
  valores,
  formatar,
  maximo,
}: {
  valores: ValoresDosLugares;
  formatar: (valor: number) => string;
  maximo?: number;
}) {
  const presentes = lugaresPresentes(valores);
  if (!presentes.length) return null;
  const topo = maximo ?? Math.max(...presentes.map((l) => l.valor));
  return (
    <ul className="saude-cuidado-lugares">
      {presentes.map((l) => (
        <li key={l.chave} className={l.classe}>
          <span className="saude-cuidado-lugar">{l.nome}</span>{' '}
          <span className="saude-cuidado-trilho" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (l.valor / topo) * 100).toFixed(1)}%` }} />
          </span>{' '}
          <span className="saude-cuidado-valor">{formatar(l.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

const INDICADORES_DOS_NASCIMENTOS = [
  { campo: 'consultas7', nome: 'Pré-natal com 7 ou mais consultas' },
  { campo: 'cesareas', nome: 'Partos cesáreos' },
  { campo: 'maesAdolescentes', nome: 'Mães de 10 a 19 anos' },
  { campo: 'baixoPeso', nome: 'Nascidos com menos de 2.500 g' },
] as const;

function PainelDosNascimentos({
  indicador,
  anos,
  final,
}: {
  indicador: (typeof INDICADORES_DOS_NASCIMENTOS)[number];
  anos: readonly AnoDosNascimentos[];
  final: AnoDosNascimentos;
}) {
  const id = useId();
  const series = LUGARES_DA_SAUDE.map((l) => ({
    lugar: l.chave,
    pontos: anos.map((a) => ({ ano: a.ano, valor: a[indicador.campo][l.chave as keyof ValoresDosLugares] })),
  }));
  const valores = series.flatMap((s) => s.pontos.flatMap((p) => (p.valor === null ? [] : [p.valor])));
  const primeiroPreliminar = anos.find((a) => a.preliminar)?.ano;
  const deOrleans = final.deOrleans[indicador.campo];
  const nascidos = final.nascidos.orleans;
  return (
    <figure className="saude-cuidado-painel" aria-labelledby={id}>
      <figcaption id={id}>
        <strong>{indicador.nome}</strong>{' '}
        <span>
          {emPct(final[indicador.campo].orleans)}
          {deOrleans !== null && nascidos !== null && ` · ${numero(deOrleans)} de ${numero(nascidos)} nascidos`} em{' '}
          {final.ano}
        </span>
      </figcaption>
      <SerieDoIdeb
        series={series}
        lugares={LUGARES_DA_SAUDE}
        unidade="%"
        casas={1}
        escala={escalaJusta(valores, 5)}
        faixa={primeiroPreliminar === undefined ? undefined : { desde: primeiroPreliminar, rotulo: 'preliminar' }}
        nomeNaPonta
        descricao={`${indicador.nome}, por lugar, de ${anos[0]?.ano} a ${anos.at(-1)?.ano}`}
      />
    </figure>
  );
}

function BlocoDosNascimentos({ bloco }: { bloco: Bloco<'nascimentos'> }) {
  const final = ultimoFinal(bloco.anos);
  if (!final) return null;
  const preliminares = bloco.anos.filter((a) => a.preliminar).map((a) => a.ano);
  return (
    <BlocoDoCaderno
      id={ID.nascimentos}
      titulo="Nascimentos"
      fonte={bloco.fonte}
      ano={`${bloco.anos[0]?.ano} a ${bloco.anos.at(-1)?.ano}`}
      nota="Nascidos vivos de mães que moram em cada lugar. O percentual de Orleans vem com o número absoluto ao lado. Cada gráfico tem a escala própria: os indicadores medem coisas diferentes."
    >
      <div className="saude-cuidado-abertura">
        <p className="saude-cuidado-frase">
          Em {final.ano}, nasceram {contagem(final.nascidos.orleans)} crianças de mães que moram em Orleans.
        </p>
        <div className="saude-cuidado-nascidos">
          <BarrasPorAno
            barras={bloco.anos.map((a) => ({ ano: a.ano, valor: a.nascidos.orleans }))}
            unidade="indice"
            casas={0}
            faixa={{ anos: preliminares, rotulo: 'preliminar' }}
            descricao="Nascidos por ano de mães que moram em Orleans"
          />
        </div>
      </div>
      {preliminares.length > 0 && (
        <p className="saude-cuidado-preliminar">
          {preliminares.join(' e ')}: {AVISO_DE_PRELIMINAR}.
        </p>
      )}
      <div className="saude-cuidado-paineis">
        {INDICADORES_DOS_NASCIMENTOS.map((indicador) => (
          <PainelDosNascimentos key={indicador.campo} indicador={indicador} anos={bloco.anos} final={final} />
        ))}
      </div>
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
  const preliminares = bloco.anos.filter((a) => a.preliminar).map((a) => a.ano);
  return (
    <BlocoDoCaderno
      id={ID.mortalidade}
      titulo="Mortalidade infantil"
      fonte={bloco.fonte}
      ano={janela ? `${janela.de} a ${janela.ate}` : undefined}
      nota={
        <>
          Óbitos de menores de 1 ano por mil nascidos vivos, pela residência. A taxa de 5 anos soma os óbitos e os
          nascidos do período e divide uma vez.
          {bloco.ibge &&
            ` O IBGE publica a mesma taxa (${porMil(bloco.ibge.taxa)} por mil em ${bloco.ibge.ano}), feita com os mesmos dados do DATASUS: ${bloco.difereDoIbge ? 'a conta difere, e o caso está em Discrepâncias' : 'a conta bate'}.`}
        </>
      }
    >
      <Alternador rotulo="Período" opcoes={OPCOES_DA_MORTALIDADE} valor={visao} aoMudar={setVisao} />
      {visao === 'janela'
        ? janela && (
            <div className="saude-cuidado-lado-a-lado">
              <div className="saude-cuidado-destaque">
                <span className="saude-cuidado-numero">{porMil(janela.taxa)}</span>
                <p className="saude-cuidado-frase">{fraseDaJanela(janela)}</p>
                {janela.preliminar && (
                  <p className="saude-cuidado-preliminar">
                    {janela.ate}: {AVISO_DE_PRELIMINAR}.
                  </p>
                )}
              </div>
              <BarrasDosLugares valores={bloco.janelaPorLugar} formatar={porMil} />
            </div>
          )
        : bloco.anos.length > 0 && (
            <>
              <BarrasPorAno
                barras={bloco.anos.map((a) => ({ ano: a.ano, valor: a.obitos }))}
                unidade="indice"
                casas={0}
                faixa={{ anos: preliminares, rotulo: 'preliminar' }}
                descricao="Óbitos de menores de 1 ano em Orleans, por ano"
              />
              <p className="saude-cuidado-taxas">
                Por mil nascidos:{' '}
                {bloco.anos.map((a) => `${a.ano}: ${a.taxa === null ? '—' : porMil(a.taxa)}`).join(' · ')}
              </p>
              <p className="saude-cuidado-frase">
                Em Orleans nascem poucas centenas de crianças por ano: um óbito a mais ou a menos muda muito a taxa de
                um ano para o outro. Por isso o número principal é o de 5 anos.
              </p>
            </>
          )}
    </BlocoDoCaderno>
  );
}

// A cobertura muda uma vez por ano: um ponto por ano, a última competência dele.
function coberturaPorAno(serie: Bloco<'aps'>['serie']) {
  const porAno = new Map<number, { competencia: string; cobertura: number }>();
  for (const { competencia: periodo, cobertura } of serie) {
    if (cobertura === null) continue;
    porAno.set(Number(periodo.slice(0, 4)), { competencia: periodo, cobertura });
  }
  return [...porAno.entries()].sort(([a], [b]) => a - b);
}

function BlocoDaAps({ bloco }: { bloco: Bloco<'aps'> }) {
  const porAno = coberturaPorAno(bloco.serie);
  const ultimo = porAno.at(-1);
  const anoIncompleto = ultimo && !ultimo[1].competencia.endsWith('-12') ? ultimo : undefined;
  const valores = porAno.map(([, p]) => p.cobertura);
  const capacidade = bloco.capacidade !== null && bloco.populacao !== null;
  return (
    <BlocoDoCaderno
      id={ID.aps}
      titulo="Atenção primária"
      fonte={bloco.fonte}
      ano={competencia(bloco.competencia)}
      nota="A cobertura é a capacidade das equipes (cada equipe de saúde da família atende uma quantidade de pessoas definida pelo Ministério) dividida pela população: por isso passa de 100% quando há mais capacidade que moradores. A fonte não publica a região."
    >
      <div className="saude-cuidado-lado-a-lado">
        <div className="saude-cuidado-destaque">
          <p className="saude-cuidado-frase">
            Em {competencia(bloco.competencia)}, as {contagem(bloco.esf)} equipes de saúde da família têm capacidade
            para {contagem(bloco.capacidade)} pessoas. Orleans tem {contagem(bloco.populacao)} moradores.
          </p>
          {capacidade && (
            <div
              className="saude-cuidado-capacidade"
              role="img"
              aria-label={`Capacidade de ${contagem(bloco.capacidade)} pessoas e ${contagem(bloco.populacao)} moradores`}
            >
              {[
                ['Capacidade', bloco.capacidade as number],
                ['Moradores', bloco.populacao as number],
              ].map(([nome, valor]) => (
                <span key={nome}>
                  <span>{nome}</span>
                  <span className="saude-cuidado-trilho">
                    <span
                      style={{
                        width: `${((Number(valor) / Math.max(bloco.capacidade as number, bloco.populacao as number)) * 100).toFixed(1)}%`,
                      }}
                    />
                  </span>
                </span>
              ))}
            </div>
          )}
          <p className="saude-cuidado-frase">
            Cobertura de {emPct(bloco.cobertura.orleans)}: passa de 100% porque conta a capacidade, não as pessoas
            atendidas.
          </p>
          <BarrasDosLugares valores={bloco.cobertura} formatar={emPct} />
        </div>
        {porAno.length > 0 && (
          <figure className="saude-cuidado-painel">
            <figcaption>
              <strong>Cobertura em Orleans, por ano</strong>
              {anoIncompleto && (
                <span>
                  {' '}
                  {anoIncompleto[0]}: até {competencia(anoIncompleto[1].competencia)}
                </span>
              )}
            </figcaption>
            <SerieDoIdeb
              series={[{ lugar: 'orleans', pontos: porAno.map(([ano, p]) => ({ ano, valor: p.cobertura })) }]}
              lugares={LUGARES_DA_SAUDE}
              unidade="%"
              casas={1}
              escala={escalaJusta([...valores, 100], 10)}
              referencia={{ valor: 100, rotulo: '100% da população' }}
              descricao="Cobertura da atenção primária em Orleans, por ano"
            />
          </figure>
        )}
      </div>
    </BlocoDoCaderno>
  );
}

function BlocoDosLeitos({ bloco }: { bloco: Bloco<'leitos'> }) {
  const lugares = lugaresPresentes(bloco.existentes).flatMap((l) => {
    const sus = bloco.sus[l.chave as keyof ValoresDosLugares];
    return sus === null || l.valor === 0 ? [] : [{ ...l, sus, parte: (sus / l.valor) * 100 }];
  });
  return (
    <BlocoDoCaderno
      id={ID.leitos}
      titulo="Leitos de internação"
      fonte={bloco.fonte}
      ano={competencia(bloco.competencia)}
      nota="A parte do SUS de cada lugar sai das contagens de leitos existentes e de leitos do SUS do CNES, na mesma competência."
    >
      <p className="saude-cuidado-frase">
        Em {competencia(bloco.competencia)}, Orleans tinha {contagem(bloco.existentes.orleans)} leitos de internação,{' '}
        {contagem(bloco.sus.orleans)} deles do SUS.
      </p>
      <ul className="saude-cuidado-lugares saude-cuidado-leitos">
        {lugares.map((l) => (
          <li key={l.chave} className={l.classe}>
            <span className="saude-cuidado-lugar">{l.nome}</span>{' '}
            <span className="saude-cuidado-trilho" aria-hidden="true">
              <span style={{ width: `${l.parte.toFixed(1)}%` }} />
            </span>{' '}
            <span className="saude-cuidado-valor">
              {numero(l.sus)} de {numero(l.valor)} ({emPct(l.parte)})
            </span>
          </li>
        ))}
      </ul>
      <p className="saude-cuidado-legenda">Barra cheia: leitos do SUS; o resto do trilho, leitos não SUS.</p>
    </BlocoDoCaderno>
  );
}

type AnoDasInternacoes = Bloco<'internacoes'>['anos'][number];
const fechadoOuUltimo = (anos: readonly AnoDasInternacoes[]) =>
  [...anos].reverse().find((a) => !anoEmCurso(a.ano)) ?? anos.at(-1);

function BlocoDasInternacoes({ bloco }: { bloco: Bloco<'internacoes'> }) {
  const ano = fechadoOuUltimo(bloco.anos);
  if (!ano) return null;
  const emCurso = bloco.anos.filter((a) => anoEmCurso(a.ano)).map((a) => a.ano);
  return (
    <BlocoDoCaderno
      id={ID.internacoes}
      titulo="Internações de residentes"
      fonte={bloco.fonte}
      ano={`${bloco.anos[0]?.ano} a ${bloco.anos.at(-1)?.ano}`}
      nota="Internações pelo SUS de quem mora em cada lugar, onde quer que tenham sido feitas, pelo ano de processamento. A contagem por local de internação é outra visão e não se soma a esta."
    >
      <p className="saude-cuidado-frase">
        Em {ano.ano}, {contagem(ano.internacoes.orleans)} internações de moradores de Orleans
        {ano.porMilMoradores !== null &&
          `: ${formatarValor(ano.porMilMoradores, 'indice', 1)} por mil moradores (${contagem(ano.populacao)} moradores, IBGE)`}
        .
      </p>
      <BarrasPorAno
        barras={bloco.anos.map((a) => ({ ano: a.ano, valor: a.porMilMoradores }))}
        unidade="indice"
        casas={1}
        faixa={{ anos: emCurso, rotulo: 'ano em curso' }}
        descricao="Internações de residentes de Orleans por mil moradores, por ano"
      />
    </BlocoDoCaderno>
  );
}

function BlocoDoPlano({ bloco }: { bloco: Bloco<'plano'> }) {
  return (
    <BlocoDoCaderno
      id={ID.plano}
      titulo="Plano de saúde"
      fonte={bloco.fonte}
      ano={bloco.ano}
      nota="Beneficiários de planos de assistência médica com endereço em Orleans, divididos pelos moradores estimados pelo IBGE no ano. O arquivo da ANS não traz a população."
    >
      <div className="saude-cuidado-destaque">
        <span className="saude-cuidado-numero">{emPct(bloco.percentual)}</span>
        <p className="saude-cuidado-frase">
          Em {bloco.ano}, {emPct(bloco.percentual)} dos moradores tinham plano de assistência médica:{' '}
          {contagem(bloco.assistenciaMedica)} de {contagem(bloco.populacao)} moradores (IBGE). Outros{' '}
          {contagem(bloco.odontologico)} tinham plano só odontológico.
        </p>
      </div>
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
      <FaixaDeNumeros itens={destaques(dados)} />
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
