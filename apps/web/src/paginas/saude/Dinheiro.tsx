// Aba Dinheiro do caderno de Saúde: o mínimo de 15% da LC 141, o gasto da função 10, de onde vem o dinheiro, a
// comparação com SC, os repasses do FNS e as ações do Fundo Municipal de Saúde. Só exercício encerrado, em reais
// nominais. Número principal é o SIOPS ou o conferido; a diferença entre fontes só aponta para Discrepâncias.
import { saudeDinheiroSchema, type SaudeDinheiro } from '@orleans-em-dados/contracts';
import { useId, useState } from 'react';
import { useApi } from '../../api';
import { Estado } from '../../components';
import { posicao } from '../../comparacao';
import { formatarValor, LUGARES } from '../../educacao';
import {
  Alternador,
  BarrasHorizontais,
  BarrasPorAno,
  BlocoDoCaderno,
  CabecalhoDoCaderno,
  SerieDoIdeb,
} from '../../educacao/componentes';
import { moeda, moedaCompacta } from '../../format';
import { anosComDiferenca, fraseDoMinimo, seloDoIndice } from '../../saude';
import { seloPorAnos } from '../../selos';
import './Dinheiro.css';

const emPct = (valor: number | null) => formatarValor(valor, '%', 1);
const emLista = (itens: readonly (string | number)[]) =>
  new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' }).format(itens.map(String));
const periodo = (anos: readonly { ano: number }[]) =>
  anos.length > 1 ? `${anos[0]?.ano} a ${anos.at(-1)?.ano}` : String(anos[0]?.ano ?? '');

type Bloco<K extends keyof SaudeDinheiro> = NonNullable<SaudeDinheiro[K]>;

function LinkParaDiscrepancias() {
  return <a href="/discrepancias">Ver em Discrepâncias</a>;
}

function BlocoDoIndice({ bloco }: { bloco: Bloco<'indice'> }) {
  const ultimo = bloco.anos.at(-1);
  const diferentes = anosComDiferenca(bloco.anos);
  return (
    <BlocoDoCaderno
      titulo="O mínimo de 15%"
      selo={seloDoIndice(bloco.anos)}
      fonte={bloco.fonte}
      ano={periodo(bloco.anos)}
      nota="A LC 141/2012 manda o município aplicar pelo menos 15% da receita de impostos em ações e serviços públicos de saúde. O SIOPS publica o percentual truncado; o SICONFI, arredondado."
    >
      <p className="saude-dinheiro-frase">{ultimo && fraseDoMinimo(ultimo)}</p>
      <BarrasPorAno
        barras={bloco.anos.map((a) => ({ ano: a.ano, valor: a.percentual }))}
        descricao="Percentual da receita de impostos aplicado em saúde, por ano"
        unidade="%"
        casas={2}
        maximo={35}
        minimo={{ valor: ultimo?.minimo ?? 15, rotulo: 'Mínimo da LC 141' }}
        detalhar={(barra) => {
          const ano = bloco.anos.find((a) => a.ano === barra.ano);
          return ano?.aplicado ? `${moeda(ano.aplicado)} aplicados em saúde` : null;
        }}
      />
      {diferentes.length > 0 && (
        <details className="saude-dinheiro-aviso">
          <summary>SIOPS e SICONFI registram valores diferentes em {emLista(diferentes)}</summary>
          <p>As duas fontes recebem os dados da Prefeitura. Os valores ficam lado a lado, sem dizer qual está certo.</p>
          <LinkParaDiscrepancias />
        </details>
      )}
    </BlocoDoCaderno>
  );
}

type Valores = 'nominal' | 'corrigido';
const OPCOES_DE_VALORES = [
  { valor: 'nominal', nome: 'Nominal' },
  { valor: 'corrigido', nome: 'Corrigido pelo IPCA' },
] as const;

function BlocoDoGasto({ bloco, inflacao }: { bloco: Bloco<'gasto'>; inflacao: SaudeDinheiro['inflacao'] }) {
  const [valores, setValores] = useState<Valores>('nominal');
  const ultimo = bloco.anos.at(-1);
  const corrigido = inflacao !== null && valores === 'corrigido';
  const conferidos = bloco.anos.filter((a) => a.conferencia === 'conferido').map((a) => a.ano);
  return (
    <BlocoDoCaderno
      titulo="Quanto foi gasto com saúde"
      selo={seloPorAnos('o Portal da Transparência', [{ anos: bloco.anos.map((a) => a.ano), conferidos }])}
      fonte={bloco.fonte}
      ano={periodo(bloco.anos)}
      nota="A função 10 da DCA, no valor liquidado, conferida com a soma das ações do Fundo Municipal de Saúde no Portal da Transparência. O gasto por morador divide pelo número de moradores do IBGE no ano."
    >
      {ultimo && ultimo.liquidado !== null && (
        <p className="saude-dinheiro-frase">
          Em {ultimo.ano}, a Prefeitura gastou {moeda(ultimo.liquidado)} com saúde
          {ultimo.porMorador !== null && `, ${moeda(ultimo.porMorador)} por morador`}
          {ultimo.participacao !== null && `, ${emPct(ultimo.participacao)} da despesa do município`}.
          {bloco.crescimentoReal &&
            ` Descontada a inflação, o gasto ${bloco.crescimentoReal.percentual < 0 ? 'caiu' : 'cresceu'} ${emPct(Math.abs(bloco.crescimentoReal.percentual))} entre ${bloco.crescimentoReal.de} e ${bloco.crescimentoReal.ate}.`}
        </p>
      )}
      {inflacao && <Alternador rotulo="Valores" opcoes={OPCOES_DE_VALORES} valor={valores} aoMudar={setValores} />}
      <p className="saude-dinheiro-legenda">
        {corrigido ? `Em reais de ${inflacao.anoBase}, corrigidos pelo IPCA médio de cada ano.` : 'Em reais nominais.'}
      </p>
      <BarrasPorAno
        barras={bloco.anos.map((a) => ({ ano: a.ano, valor: corrigido ? a.corrigido : a.liquidado }))}
        descricao="Gasto liquidado com saúde, por ano"
        formatar={(valor) => moedaCompacta(valor)}
        detalhar={(barra) => {
          const ano = bloco.anos.find((a) => a.ano === barra.ano);
          return ano?.porMorador ? `${moeda(ano.porMorador)} por morador` : null;
        }}
      />
      {ultimo && ultimo.subfuncoes.length > 0 && (
        <>
          <h3 className="saude-dinheiro-subtitulo">Por subfunção, em {ultimo.ano}</h3>
          <BarrasHorizontais
            itens={ultimo.subfuncoes.map((s) => ({ nome: s.nome, valor: s.liquidado, percentual: s.percentual }))}
            descricao={`Gasto com saúde por subfunção, ${ultimo.ano}`}
            formatar={(valor) => moeda(valor)}
            detalhar={(item) => (item.percentual === null ? null : `${emPct(item.percentual)} da função`)}
          />
          <ul className="saude-dinheiro-partes">
            {ultimo.subfuncoes.map((s) => (
              <li key={s.codigo}>
                {s.nome}: {emPct(s.percentual)}
              </li>
            ))}
          </ul>
        </>
      )}
    </BlocoDoCaderno>
  );
}

function BlocoDeOndeVem({ bloco }: { bloco: Bloco<'deOndeVem'> }) {
  const ano = bloco.anos.at(-1);
  if (!ano) return null;
  return (
    <BlocoDoCaderno
      titulo="De onde vem o dinheiro"
      fonte={bloco.fonte}
      ano={ano.ano}
      nota="A despesa total com saúde declarada ao SIOPS. Recursos próprios são o que conta para o mínimo de 15%; outros recursos, o que foi custeado com transferências e outras fontes. A receita de transferências é outra conta e não se soma à despesa."
    >
      <p className="saude-dinheiro-frase">
        Em {ano.ano}, a despesa total com saúde foi de {moeda(ano.despesaTotal)}.
      </p>
      <BarrasHorizontais
        itens={[
          { nome: 'Recursos próprios', valor: ano.proprios },
          { nome: 'Outros recursos', valor: ano.outrosRecursos },
        ]}
        descricao={`Despesa com saúde por origem do recurso, ${ano.ano}`}
        formatar={(valor) => moeda(valor)}
      />
      <h3 className="saude-dinheiro-subtitulo">Transferências recebidas para a saúde, em {ano.ano}</h3>
      <BarrasHorizontais
        itens={[
          { nome: 'Da União', valor: ano.transferencias.uniao },
          { nome: 'Do Estado', valor: ano.transferencias.estado },
          { nome: 'Outras', valor: ano.transferencias.outras },
        ]}
        descricao={`Transferências para a saúde por origem, ${ano.ano}`}
        formatar={(valor) => moeda(valor)}
      />
    </BlocoDoCaderno>
  );
}

const PAINEIS_DA_COMPARACAO = [
  { campo: 'despesaPorHabitante', nome: 'Despesa com saúde por habitante', emReais: true },
  { campo: 'recursosProprios', nome: 'Recursos próprios aplicados em saúde (LC 141)', referencia: 15 },
  { campo: 'pessoalNaDespesa', nome: 'Pessoal na despesa com saúde' },
  { campo: 'transferenciasNaDespesa', nome: 'Transferências do SUS na despesa com saúde' },
] as const;

type PainelDaComparacao = (typeof PAINEIS_DA_COMPARACAO)[number];
type AnoDosIndicadores = Bloco<'indicadores'>['anos'][number];

// A escala justa: um pouco abaixo do menor e acima do maior valor, em passos redondos, para a diferença entre Orleans e
// SC aparecer; a referência (o mínimo de 15%) entra na conta. A escala que não começa em zero é escrita pelo gráfico.
function escalaJusta(valores: readonly number[], passo: number) {
  if (!valores.length) return { min: 0, max: passo };
  const min = Math.max(0, Math.floor(Math.min(...valores) / passo) * passo - passo);
  return { min, max: Math.ceil(Math.max(...valores) / passo) * passo + passo };
}

// "Em 2025, R$ 94,15 acima de Santa Catarina." Em pontos nos percentuais; sem SC no ano, não compara.
function fraseDoPainel(painel: PainelDaComparacao, ano: AnoDosIndicadores) {
  const { orleans, santaCatarina } = ano[painel.campo];
  if (orleans === null || santaCatarina === null) return null;
  if ('emReais' in painel) {
    const diferenca = Math.round((orleans - santaCatarina) * 100) / 100;
    if (diferenca === 0) return `Em ${ano.ano}, igual a Santa Catarina.`;
    return `Em ${ano.ano}, ${moeda(Math.abs(diferenca))} ${diferenca > 0 ? 'acima' : 'abaixo'} de Santa Catarina.`;
  }
  const onde = posicao(orleans, santaCatarina, { em: 'pontos' });
  if (!onde) return null;
  return onde.sentido === 'igual'
    ? `Em ${ano.ano}, igual a Santa Catarina.`
    : `Em ${ano.ano}, ${onde.texto} ${onde.sentido} de Santa Catarina.`;
}

const LUGARES_DA_COMPARACAO = LUGARES.filter((l) => l.chave !== 'brasil');

function PainelDaComparacao({ painel, anos }: { painel: PainelDaComparacao; anos: readonly AnoDosIndicadores[] }) {
  const id = useId();
  const ultimo = anos.at(-1);
  if (!ultimo) return null;
  const series = (['orleans', 'santaCatarina'] as const).map((lugar) => ({
    lugar,
    pontos: anos.map((a) => ({ ano: a.ano, valor: a[painel.campo][lugar] })),
  }));
  const valores = series.flatMap((s) => s.pontos.flatMap((p) => (p.valor === null ? [] : [p.valor])));
  const referencia = 'referencia' in painel ? painel.referencia : undefined;
  const frase = fraseDoPainel(painel, ultimo);
  return (
    <figure className="saude-dinheiro-painel" aria-labelledby={id}>
      <figcaption id={id}>
        <strong>{painel.nome}</strong>
        {frase && <span> {frase}</span>}
      </figcaption>
      <SerieDoIdeb
        series={series}
        lugares={LUGARES_DA_COMPARACAO}
        unidade="%"
        casas={1}
        formatar={'emReais' in painel ? (v) => moeda(v) : undefined}
        escala={escalaJusta(
          referencia === undefined ? valores : [...valores, referencia],
          'emReais' in painel ? 200 : 5,
        )}
        referencia={referencia === undefined ? undefined : { valor: referencia, rotulo: 'Mínimo da LC 141' }}
        nomeNaPonta
        descricao={`${painel.nome}, Orleans e Santa Catarina, de ${anos[0]?.ano} a ${ultimo.ano}`}
      />
    </figure>
  );
}

function BlocoDaComparacao({ bloco }: { bloco: Bloco<'indicadores'> }) {
  if (!bloco.anos.length) return null;
  return (
    <BlocoDoCaderno titulo="Comparado com Santa Catarina" fonte={bloco.fonte} ano={periodo(bloco.anos)}>
      <p className="saude-dinheiro-frase">
        Os indicadores que o SIOPS calcula com o que cada município declara, Orleans ao lado de Santa Catarina, ano a
        ano.
      </p>
      <div className="saude-dinheiro-paineis">
        {PAINEIS_DA_COMPARACAO.map((painel) => (
          <PainelDaComparacao key={painel.campo} painel={painel} anos={bloco.anos} />
        ))}
      </div>
    </BlocoDoCaderno>
  );
}

const NOMES_DO_FNS: Record<string, string> = {
  manutencao: 'Manutenção',
  estruturacao: 'Estruturação',
  atencao_primaria: 'Atenção primária',
  mac: 'Média e alta complexidade',
  assistencia_farmaceutica: 'Assistência farmacêutica',
  gestao_do_sus: 'Gestão do SUS',
  vigilancia_em_saude: 'Vigilância em saúde',
  atencao_especializada: 'Atenção especializada',
  apoio_extraordinario: 'Apoio financeiro extraordinário',
};
const nomeDoFns = (chave: string) => NOMES_DO_FNS[chave] ?? chave.replaceAll('_', ' ');

function BlocoDoFns({ bloco }: { bloco: Bloco<'fns'> }) {
  const ano = bloco.anos.at(-1);
  if (!ano) return null;
  return (
    <BlocoDoCaderno
      titulo="Repasses do Fundo Nacional de Saúde"
      fonte={bloco.fonte}
      ano={ano.ano}
      nota="O que a União repassou ao Fundo Municipal de Saúde, em regime de caixa: conta quando o dinheiro chega. O SIOPS conta a receita do exercício, e os dois não se somam nem se conferem."
    >
      {ano.blocos.map((b) => (
        <div key={b.bloco}>
          <h3 className="saude-dinheiro-subtitulo">
            {nomeDoFns(b.bloco)}, {ano.ano}: {moeda(b.liquido)} líquidos
          </h3>
          <BarrasHorizontais
            itens={b.grupos.map((g) => ({ nome: nomeDoFns(g.grupo), valor: g.liquido }))}
            descricao={`Repasses do bloco ${nomeDoFns(b.bloco)} por grupo, ${ano.ano}`}
            formatar={(valor) => moeda(valor)}
          />
        </div>
      ))}
      <p className="saude-dinheiro-legenda">Valores líquidos, em regime de caixa.</p>
    </BlocoDoCaderno>
  );
}

const NOMES_DA_NATUREZA = { pessoal: 'Pessoal', custeio: 'Custeio', investimento: 'Investimento', outras: 'Outras' };

function BlocoDasAcoes({ bloco }: { bloco: Bloco<'acoes'> }) {
  const ano = bloco.anos.at(-1);
  if (!ano) return null;
  return (
    <BlocoDoCaderno
      titulo="Em que o dinheiro foi gasto"
      fonte={bloco.fonte}
      ano={ano.ano}
      nota="As ações do Fundo Municipal de Saúde no Portal da Transparência, no valor liquidado. Cada ação e cada natureza seguem fonte única; só o total tem par na DCA."
    >
      {ano.totalConferido && (
        <p className="saude-dinheiro-frase">O total confere com a função 10 da DCA, ao centavo, nas três etapas.</p>
      )}
      <BarrasHorizontais
        itens={ano.acoes.map((a) => ({ nome: a.nome, valor: a.liquidado }))}
        descricao={`Gasto com saúde por ação, ${ano.ano}`}
        formatar={(valor) => moeda(valor)}
      />
      <h3 className="saude-dinheiro-subtitulo">Por natureza, em {ano.ano}</h3>
      <BarrasHorizontais
        itens={ano.naturezas.map((n) => ({
          nome: NOMES_DA_NATUREZA[n.chave],
          valor: n.liquidado,
          percentual: n.percentual,
        }))}
        descricao={`Gasto com saúde por natureza, ${ano.ano}`}
        formatar={(valor) => moeda(valor)}
        detalhar={(item) => (item.percentual === null ? null : `${emPct(item.percentual)} do total`)}
      />
    </BlocoDoCaderno>
  );
}

function Conteudo({ dados }: { dados: SaudeDinheiro }) {
  return (
    <>
      <p className="saude-dinheiro-csv">
        <a href="/api/saude/dinheiro.csv" className="botao-link">
          Baixar CSV ↓
        </a>
      </p>
      {dados.indice && <BlocoDoIndice bloco={dados.indice} />}
      {dados.gasto && <BlocoDoGasto bloco={dados.gasto} inflacao={dados.inflacao} />}
      {dados.deOndeVem && <BlocoDeOndeVem bloco={dados.deOndeVem} />}
      {dados.indicadores && <BlocoDaComparacao bloco={dados.indicadores} />}
      {dados.fns && <BlocoDoFns bloco={dados.fns} />}
      {dados.acoes && <BlocoDasAcoes bloco={dados.acoes} />}
    </>
  );
}

export default function DinheiroDaSaude() {
  const { dados, carregando, erro } = useApi('/api/saude/dinheiro', saudeDinheiroSchema);
  return (
    <>
      <CabecalhoDoCaderno titulo="Quanto Orleans gasta com saúde" semLegenda>
        O mínimo que a lei manda aplicar, o gasto por morador, de onde vem o dinheiro e os repasses do SUS. Os valores
        são nominais e só de exercício encerrado.
      </CabecalhoDoCaderno>
      <Estado carregando={carregando} erro={erro} />
      {dados && !dados.disponivel && <p className="aviso">Os dados desta aba ainda não foram coletados.</p>}
      {dados?.disponivel && <Conteudo dados={dados} />}
    </>
  );
}
