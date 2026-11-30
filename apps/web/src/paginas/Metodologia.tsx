import { PRIMEIRO_EXERCICIO } from '@orleans-em-dados/contracts';
import { FRASE_DA_DIFERENCA } from '../conferido';
import { CONTATO_DE_PRIVACIDADE } from '../privacidade';

// O último exercício que o Farol do TCE-SC não publica, pela consulta.
const anoAntes = (chave: string) => (PRIMEIRO_EXERCICIO[chave] ?? 0) - 1;

const REPO = 'https://github.com/ByelBardini/orleans-em-dados/blob/main/docs';
const LEI_DO_PNE = 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15388.htm';

export default function Metodologia() {
  return (
    <>
      <div className="abertura">
        <h1 className="manchete">
          Cada número aqui pode ser <em>conferido</em> na fonte original.
        </h1>
        <div className="abertura-lado">
          <p className="capitular">
            As finanças vêm do Portal da Transparência de Orleans e do Farol do TCE-SC. O número principal do painel é
            só a parte em que as duas fontes coincidem, e o que difere fica listado na seção Discrepâncias. A despesa
            por função vem do SICONFI, e o retrato da cidade, do IBGE. A educação soma INEP, SIOPE e MEC.
          </p>
        </div>
      </div>

      <div className="colunas">
        <article className="secao larga texto-corrido">
          <h2 style={{ marginTop: 0 }}>De onde vêm os dados</h2>
          <p>
            Os valores são coletados do <strong>Portal da Transparência</strong> de Orleans, nas consultas{' '}
            <code>57153</code> (Receitas Orçamentárias), <code>57140</code> (Execução Detalhada de Despesas) e{' '}
            <code>57170</code> (Despesas Orçamentárias), e do <strong>Farol do TCE-SC</strong>, que reúne o que o
            município envia ao Tribunal de Contas. O site lê cópias já conferidas com o total de cada fonte; não
            consulta as fontes a cada acesso.
          </p>
          <p>
            Os valores por morador usam a população do IBGE (censos e estimativas anuais): o número do próprio ano, ou o
            anterior mais próximo quando o IBGE não estimou aquele ano. Em cada valor, o texto diz qual divisor foi
            usado. Os textos em linguagem simples, como “repasses da União e do Estado”, agrupam os códigos oficiais de
            receita pelos dois primeiros dígitos.
          </p>

          <h2>IBGE e SICONFI</h2>
          <p>
            O IBGE cobre população, território, situação do domicílio, pirâmide etária, rendimento e PIB. Não há outra
            fonte para comparar: cada número leva fonte única, sem conferência, com o próprio ano. Na coleta, as partes
            de cada tabela são conferidas com o total da própria tabela.
          </p>
          <p>
            Em Conheça Orleans, os cartões trazem Santa Catarina e Brasil ao lado de Orleans, nas mesmas tabelas do IBGE
            e no mesmo ano. O número do estado e o do país valem para todos os moradores juntos: não são a média simples
            dos municípios. Cada número diz quanto está acima ou abaixo, em pontos quando já é percentual. Verde e
            vermelho só aparecem no dinheiro, onde mais é melhor.
          </p>
          <p>
            O SICONFI cobre a despesa por função, pela DCA, Anexo I-E, que o município entrega ao Tesouro Nacional. A
            DCA só existe depois do exercício encerrado, e o prazo de entrega é 30 de abril do ano seguinte.
          </p>
          <p>
            O total da despesa por função é comparado com o TCE-SC, nas três etapas. Quando fecha, leva “conferido com o
            TCE-SC”; num ano sem coleta do Tribunal, leva fonte única; com diferença, o valor de cada fonte vai para{' '}
            <a href="/discrepancias">Discrepâncias</a>. Cada função leva fonte única, sem conferência, porque o TCE-SC
            coletado não tem esse recorte, e função não é entidade: igualdade do total não confere cada função. A função
            12, Educação, é a única com par: é comparada com a soma das ações de educação no Portal da Transparência.
          </p>
          <p>
            A função Legislativa é a Câmara: fica à parte, fora do total e da participação das outras funções, como na
            aba Despesas.
          </p>
          <p>
            O PIB per capita é calculado aqui, com o PIB e a população do IBGE. Em 2023, divide pelo Censo 2022, porque
            o IBGE não estimou aquele ano, e o resultado de Orleans, R$ 59.547,10, é o mesmo que o IBGE publica.
          </p>
          <p>
            Para o Brasil, a mesma conta dá R$ 53.886,67. As Contas Nacionais do IBGE publicam R$ 51.693,92 para o mesmo
            ano: o PIB é igual, e a população é outra, 211,7 milhões em vez dos 203,1 milhões do Censo. O painel compara
            com o primeiro, porque Orleans também divide pelo Censo.
          </p>
          <p>
            PIB per capita não é a renda do morador: divide pela população tudo o que é produzido na cidade, e pode
            refletir uma atividade concentrada. Por isso o rendimento domiciliar do Censo aparece ao lado. A despesa por
            função está em valores nominais, sem correção pela inflação: a comparação entre anos usa a participação de
            cada função no total. Gastar mais numa área não prova serviço melhor, e a função Educação não é o índice
            constitucional de educação.
          </p>

          <h2>O que aparece no painel</h2>
          <p>
            O número principal é o conferido: a parte que as fontes sustentam. Por isso, ele pode ficar abaixo de cada
            uma delas, e a página sempre mostra a conta: conferido + em discrepância = total da fonte. Nas páginas de
            cada área, o símbolo ao lado de cada número diz o nível da conferência. Passe o mouse ou toque nele para ler
            o texto:
          </p>
          <ul>
            <li>
              <span className="selo-icone" aria-hidden="true">
                ✓
              </span>{' '}
              <strong>conferido com o TCE-SC</strong>: o valor que as duas fontes registram, ao centavo, por entidade,
              natureza e mês na receita, por entidade na despesa, e empenho a empenho na lista.
            </li>
            <li>
              <span className="selo-icone" aria-hidden="true">
                ✓
              </span>{' '}
              <strong>conferido com o Portal da Transparência até DD/MM</strong>: no ano em curso, a despesa vem do
              TCE-SC, só nos empenhos que têm par no Portal da Transparência até a data do último dado que o Tribunal
              recebeu.
            </li>
            <li>
              <span className="selo-icone" aria-hidden="true">
                ✓
              </span>{' '}
              <strong>conferido com o Portal da Transparência</strong>: sem data, é o gasto com educação de um exercício
              encerrado. A função 12 da DCA é igual, ao centavo, à soma das ações de educação no Portal da
              Transparência, nas três etapas. Só o total é conferido. Cada ação segue em fonte única.
            </li>
            <li>
              <span className="selo-icone" aria-hidden="true">
                –
              </span>{' '}
              <strong>fonte única, sem conferência</strong>: Orçamento, órgão e Câmara vêm de uma fonte só, e também a
              receita e a despesa do Portal da Transparência nos anos que o TCE-SC não publica. O valor aparece com este
              rótulo, porque não há com o que comparar. Na educação, é o caso de INEP, SIOPE e MEC.
            </li>
            <li>
              <strong>aguardando TCE</strong>: mês que o Tribunal ainda não recebeu. É pendência de remessa, e o valor
              entra no conferido quando a remessa chegar.
            </li>
          </ul>
          <p>
            Igualdade entre as fontes não é auditoria nem homologação contábil: mostra que as duas publicam o mesmo
            número. O que difere não some: fica em <a href="/discrepancias">Discrepâncias</a>, separado por tipo, com o
            valor de cada fonte e a situação do caso. Cada caso diz se foi conferido à mão no portal, com a data, se foi
            conferido só em parte, ou se é apenas cálculo, e aí o tipo é o mais provável. {FRASE_DA_DIFERENCA}
          </p>

          <h2>Educação: de onde vêm os dados</h2>
          <p>
            O caderno de Educação compara Orleans com Santa Catarina e o Brasil, e cada bloco traz o próprio selo, a
            fonte e o ano. Cada fonte cobre uma parte:
          </p>
          <ul>
            <li>
              <strong>INEP</strong>: rendimento, transição, distorção idade-série, alunos por turma, horas-aula,
              formação, regularidade e esforço dos docentes, nível socioeconômico, alfabetização no 2º ano, as partes do
              IDEB, ENEM e ensino superior. Leva fonte única, porque não há outra fonte para comparar.
            </li>
            <li>
              <strong>IBGE</strong>: alfabetização, frequência à escola, instrução e local da escola, do Censo; a série
              do IDEB, matrículas, docentes e escolas. O IBGE republica o INEP nos dados escolares, e isso não conta
              como conferência: leva fonte única.
            </li>
            <li>
              <strong>SIOPE</strong>: índice de 25%, Fundeb na remuneração, investimento por aluno e remuneração
              declarada dos profissionais, com os relatórios de 2020 em diante. Leva fonte única, e os relatórios de
              2012 a 2019 ainda não entraram.
            </li>
            <li>
              <strong>SICONFI</strong>: o RREO Anexo 14, comparado com o SIOPE no índice de 25% e no Fundeb, e a DCA,
              com a função 12, que é o gasto com educação. Nos índices, igualdade do percentual não confere: o SIOPE
              segue em fonte única, e o ano em que o valor difere traz um aviso e vai para{' '}
              <a href="/discrepancias">Discrepâncias</a>. O gasto leva “conferido com o Portal da Transparência” onde
              fecha, e fonte única nos anos sem coleta do Portal da Transparência.
            </li>
            <li>
              <strong>MEC</strong>: o Retrato da Educação Infantil, sobre a procura por creche, sempre com “a Prefeitura
              informou ao MEC”. Leva fonte única.
            </li>
            <li>
              <strong>Repasses</strong>: os repasses para a educação vêm da receita, e levam “conferido com o TCE-SC”. A
              rubrica fora do conferido não sai como número.
            </li>
          </ul>

          <h2>Educação: o que é rede</h2>
          <p>
            Rede é quem mantém a escola: a municipal é da Prefeitura, a estadual, do Estado, a federal, da União, e a
            privada não é do governo. A pública soma municipal, estadual e federal, e “todas” junta a pública e a
            privada. O nível socioeconômico é a exceção: ali, a pública é só estadual e municipal.
          </p>
          <p>
            O caderno abre na rede pública e compara rede com rede, porque a média geral muda com o peso de cada rede em
            cada lugar. O que a fonte não abre por rede, como o Censo, vale para todas.
          </p>

          <h2>Educação: como termina o ano</h2>
          <ul>
            <li>
              <strong>Aprovação</strong>: o aluno termina o ano e passa para a série seguinte.
            </li>
            <li>
              <strong>Reprovação</strong>: o aluno termina o ano, mas não passa.
            </li>
            <li>
              <strong>Abandono</strong>: o aluno sai da escola durante o ano.
            </li>
            <li>
              <strong>Evasão</strong>: o aluno não se matricula no ano seguinte.
            </li>
          </ul>
          <p>
            Aprovação, reprovação e abandono são do mesmo ano e somam perto de 100%. A evasão vem de outra pesquisa do
            INEP, a de transição, cujo dado mais recente é 2021–2022: é de outro período e não se soma às outras três.
            Numa cidade pequena, poucos alunos mudam muito a taxa, e um ano só não prova tendência.
          </p>

          <h2>Educação: IDEB</h2>
          <p>
            O IDEB junta a nota da prova e a aprovação, numa escala de 0 a 10, e sai a cada dois anos. A tabela da
            página separa as duas partes. Ano sem dado na série é lacuna, nunca zero, e “o melhor da série” só aparece
            quando é verdade na rede escolhida.
          </p>

          <h2>Educação: meta nacional e dado de Orleans</h2>
          <p>
            A linha de meta vem do Plano Nacional de Educação (
            <a href={LEI_DO_PNE} target="_blank" rel="noreferrer">
              Lei 15.388/2026
            </a>
            ). A meta é nacional, e o dado de frequência é do Censo 2022, anterior à lei.
          </p>
          <ul>
            <li>
              De 0 a 3 anos: atender toda a demanda manifesta por creche e, em nível nacional, ao menos 60% das
              crianças, até o fim da vigência.
            </li>
            <li>De 4 e 5 anos: universalizar a pré-escola até o 2º ano de vigência.</li>
            <li>
              De 6 a 17 anos: universalizar o acesso à escola até o 3º ano de vigência. É uma meta só, e a linha aparece
              nas faixas de 6 a 14 e de 15 a 17.
            </li>
            <li>De 18 a 24 anos, não há linha de meta.</li>
          </ul>

          <h2>Educação: declarado e medido</h2>
          <p>
            <strong>Medido</strong> é o que sai de censo, prova ou levantamento nacional do IBGE e do INEP.{' '}
            <strong>Declarado</strong> é o que a própria Prefeitura informa, sem contagem de fora: a resposta ao Retrato
            do MEC e a remuneração no SIOPE.
          </p>
          <p>
            Por isso, “não há demanda” por creche sempre vem com “a Prefeitura informou ao MEC”, e a remuneração diz
            “entre os profissionais declarados”. A quantidade de crianças na fila não tem número público: é sem dado,
            nunca zero.
          </p>

          <h2>Educação: o que não é publicado</h2>
          <ul>
            <li>Nenhum número por escola.</li>
            <li>Contagem abaixo de 5 pessoas sai como “menos de 5”, e não como o número.</li>
            <li>Mediana com menos de 10 pessoas fica sem valor.</li>
            <li>Cor ou raça e deficiência de Orleans não aparecem: os grupos são pequenos.</li>
            <li>
              Média do ENEM de rede com menos de 2 escolas não aparece, porque seria a nota de uma escola, nem o total
              que permitiria deduzi-la.
            </li>
            <li>Nome, CPF, número de inscrição e valor individual nunca entram no banco.</li>
          </ul>

          <h2>Saúde: o mínimo de 15%</h2>
          <p>
            A Lei Complementar 141, de 2012 (LC 141), manda o município aplicar em ações e serviços públicos de saúde
            pelo menos 15% da receita de impostos e das transferências constitucionais. O número vem do demonstrativo
            que a Prefeitura declara ao SIOPS, do Ministério da Saúde, no último bimestre do ano: a receita de impostos
            (a base), o valor aplicado, o mínimo em reais e o percentual.
          </p>
          <p>
            Nem toda despesa com saúde conta para o mínimo. As despesas não computadas são as pagas com transferências
            do SUS, da União e do Estado, e com outros recursos: entram na despesa total com saúde, mas não no
            percentual. Até 2019, o demonstrativo seguia outra regra e não trazia o mínimo em reais.
          </p>

          <h2>Saúde: SIOPS e SICONFI</h2>
          <p>
            O valor aplicado e o percentual também saem no Anexo 14 do RREO, no SICONFI. Quando o valor é o mesmo ao
            centavo, o ano leva o selo “conferido com o SICONFI”. O SIOPS publica o percentual truncado e o SICONFI,
            arredondado: com o mesmo valor, os dois podem diferir em 0,01 ponto, e isso não é diferença. O SICONFI não
            tem o índice de 2018 e de 2019: nesses anos, o SIOPS fica em fonte única. Quando as fontes diferem, os dois
            valores vão para <a href="/discrepancias">Discrepâncias</a>.
          </p>

          <h2>Saúde: o gasto da função 10</h2>
          <p>
            O gasto com saúde é a função 10 da DCA, no SICONFI. De 2021 em diante, ele é conferido com a soma das ações
            do Fundo Municipal de Saúde no Portal da Transparência, nas três etapas, ao centavo: o selo diz “conferido
            com o Portal da Transparência”. Antes de 2021, o Portal da Transparência não publica a despesa do Fundo, e o
            gasto fica em fonte única. O gasto por morador divide pela população do IBGE no ano.
          </p>

          <h2>Saúde: visões que não se somam</h2>
          <ul>
            <li>
              A despesa total com saúde do SIOPS e a função 10 da DCA são conceitos diferentes: ficam lado a lado em
              Discrepâncias, nunca somados.
            </li>
            <li>
              Os repasses do Fundo Nacional de Saúde são caixa (quando o dinheiro chega); o SIOPS conta a receita do
              exercício. Os dois não se somam nem se conferem.
            </li>
            <li>
              As internações são as de quem mora em Orleans, onde quer que tenham sido feitas. A contagem por local de
              internação é outra visão e não aparece.
            </li>
          </ul>

          <h2>Saúde: mortalidade em 5 anos</h2>
          <p>
            Em Orleans nascem poucas centenas de crianças por ano, e um óbito a mais ou a menos muda muito a taxa de um
            ano. Por isso o número principal é a taxa de 5 anos: soma os óbitos de menores de 1 ano e os nascidos vivos
            do período e divide uma vez, nunca a média das taxas de cada ano. O ano a ano fica a um clique, com o aviso.
          </p>

          <h2>Saúde: dado preliminar</h2>
          <p>
            O SIM e o SINASC fecham cada ano com atraso: os anos mais recentes são preliminares, como o próprio DATASUS
            declara. O painel mostra o dado preliminar com o aviso escrito de que pode mudar, e a coleta seguinte troca
            o número quando o ano fecha.
          </p>

          <h2>Saúde: IBGE e CNES são checagem</h2>
          <p>
            O IBGE publica a mortalidade infantil feita com os mesmos dados do DATASUS, e o relatório da atenção
            primária sai das equipes do CNES. Como são a mesma base republicada, a igualdade não vira selo de conferido:
            serve de checagem da conta, e a diferença, se houver, vai para Discrepâncias.
          </p>

          <h2>Saúde: o que não é publicado</h2>
          <ul>
            <li>Nenhum microdado entra no banco nem no código: só contagens que as próprias fontes publicam.</li>
            <li>
              Nenhum corte por sexo, idade ou causa com menos de 5 pessoas: o cruzamento identificaria a família num
              município pequeno.
            </li>
            <li>A lista de estabelecimentos do CNES não aparece: há consultórios de pessoa física.</li>
          </ul>

          <h2>Receita bruta e anos só do Portal da Transparência</h2>
          <p>
            Até 2019, o Portal da Transparência publica a receita bruta, antes da dedução do FUNDEB: o código traz um
            dígito a mais na frente (4 para receita, 9 para dedução), e a linha da dedução vem zerada. O TCE-SC traz o
            bruto e a dedução em linhas separadas. Por isso, nesses anos, o bruto do Portal da Transparência é comparado
            com o bruto do TCE-SC, ao centavo, e a página diz que é receita bruta. A dedução vem só do TCE-SC: aparece
            em nota ao lado da conta, nunca somada ao conferido.
          </p>
          <p>
            O Farol do TCE-SC tem receitas a partir de {PRIMEIRO_EXERCICIO.tcesc_receitas} e empenhos a partir de{' '}
            {PRIMEIRO_EXERCICIO.tcesc_empenhos}. De 2015 a {anoAntes('tcesc_receitas')}, a receita, e de 2015 a{' '}
            {anoAntes('tcesc_empenhos')}, a despesa e os empenhos são só do Portal da Transparência: aparecem com o
            rótulo de fonte única, sem conferência, e um aviso no topo da página. A lista de empenhos segue as mesmas
            regras de privacidade.
          </p>
          <p>
            Em 2020, o Portal da Transparência não publica a receita da Prefeitura; em 2018 e 2019, a do Fundo Municipal
            de Saúde; de 2018 a 2020, a da Fundação Ambiental. O total do próprio Portal da Transparência fecha sem
            elas: falta na fonte, e não na coleta. O TCE-SC registra essas receitas. O número principal fica só com o
            conferido, e um aviso diz quanto o TCE-SC registra da entidade, com o valor em{' '}
            <a href="/discrepancias">Discrepâncias</a>.
          </p>

          <h2>Como a coleta é conferida</h2>
          <ul>
            <li>A coleta pagina até alcançar o total de registros informado pela própria consulta.</li>
            <li>IDs repetidos ou mudança no total durante a coleta invalidam a cópia.</li>
            <li>
              A soma dos campos, em centavos, precisa coincidir com o <em>totalizador</em> da própria consulta. Só então
              os dados são publicados.
            </li>
            <li>
              “Conciliado com o totalizador” confirma a integridade da extração, não a contabilidade consolidada do
              município.
            </li>
          </ul>

          <h2>Limitações conhecidas</h2>
          <ul>
            <li>
              A Câmara Municipal não faz parte da seleção do Portal da Transparência; seus valores vêm do TCE-SC, com o
              rótulo de fonte única, e não somam com as entidades.
            </li>
            <li>
              O valor da consulta 57140 é o valor original dos empenhos, sem anulações. A despesa orçamentária líquida
              vem da consulta 57170, e liquidado e pago da lista de empenhos vêm do TCE-SC.
            </li>
            <li>
              O mês das receitas é inferido do sufixo do ID do registro. A comparação mês a mês com o TCE-SC confirma
              essa leitura.
            </li>
            <li>
              As entidades são identificadas pelo código no ID dos registros. O vínculo com as unidades do TCE-SC foi
              confirmado pela igualdade da despesa em 2025.
            </li>
            <li>
              Alguns nomes de órgão chegam do portal sem acentos (“SERVIO”, “GUA”). O site junta essas grafias com a
              versão correta antes de somar.
            </li>
            <li>
              O portal não informa CPF nem CNPJ dos credores, então não é possível separar pessoas físicas de empresas.
            </li>
            <li>
              A comparação com o TCE-SC está em <a href="/discrepancias">Discrepâncias</a>. O TCE recebe os dados com
              cerca de um mês de atraso: no ano em curso, o painel vai até o último mês recebido.
            </li>
          </ul>

          <h2>Privacidade</h2>
          <p>
            O Orleans em Dados é um projeto independente, sem vínculo com a Prefeitura nem com o TCE-SC. Tudo o que ele
            mostra já é público nas fontes citadas acima.
          </p>
          <ul>
            <li>
              A lista de empenhos traz o nome de quem recebe, porque a Lei Complementar 131/2009 manda o município
              divulgar o beneficiário de cada pagamento. O site republica esses nomes para a mesma finalidade, o
              acompanhamento do gasto público (LGPD, art. 7º, §§ 3º e 7º).
            </li>
            <li>
              Como o portal não informa CPF nem CNPJ, o nome sem marca de empresa ou de órgão (LTDA, S.A., ME,
              prefeitura, associação…) é tratado como de possível pessoa física: o site não mostra a descrição desses
              empenhos, que pode trazer informação de saúde ou de assistência, e a busca não procura nela. A descrição
              continua no portal oficial.
            </li>
            <li>A lista de empenhos e os arquivos para baixar ficam fora dos buscadores.</li>
            <li>
              De quem visita, o site não usa cookies e não pede cadastro. Para saber quantas pessoas abrem cada página,
              ele conta as visitas com o Cloudflare Web Analytics, que soma os acessos sem identificar quem visita. A
              escolha do tema claro ou escuro fica guardada só no seu navegador. As fontes do texto saem do próprio
              site. A hospedagem registra dados técnicos de acesso, como o endereço IP, como em qualquer site.
            </li>
            <li>
              Pedidos de correção ou remoção de dado pessoal:{' '}
              <a href={`mailto:${CONTATO_DE_PRIVACIDADE}`}>{CONTATO_DE_PRIVACIDADE}</a>. Valor ou nome que esteja
              diferente na fonte só muda lá, com o município.
            </li>
          </ul>
        </article>

        <aside className="secao estreita com-fio como-ler">
          <h2 className="secao-titulo italico" style={{ border: 0, padding: 0 }}>
            Documentação
          </h2>
          <p>
            <a href={`${REPO}/METODOLOGIA.md`}>Metodologia completa</a>
          </p>
          <p>
            <a href={`${REPO}/FONTES_DE_DADOS.md`}>Fontes de dados</a>
          </p>
          <p>
            <a href={`${REPO}/CONFERENCIA_BETHA_TCE.md`}>Conferência Portal da Transparência × TCE-SC</a>
          </p>
          <p>
            <a href={`${REPO}/DICIONARIO_DE_DADOS.md`}>Dicionário de dados</a>
          </p>
          <p>
            <a href={`${REPO}/ESPECIFICACAO_TECNICA.md`}>Especificação técnica</a>
          </p>
          <p className="nota-serif com-fio">
            Encontrou algo estranho? O código é aberto: abra uma issue no repositório.
          </p>
        </aside>
      </div>
    </>
  );
}
