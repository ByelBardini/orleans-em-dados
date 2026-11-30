# Saúde

O caderno de Saúde: dinheiro (índice de 15% da LC 141, gasto da função 10, de onde vem o dinheiro) e cuidado (nascimentos, mortalidade infantil, atenção primária, leitos, internações, plano de saúde). Tabelas em `packages/db/` ([db.md](db.md)); a linha do índice no SICONFI em [siconfi.md](siconfi.md).

## Modelo

- `saude_valores` — contagem, taxa e percentual: `indicador`, `lugar`, `recorte`, `periodo`, `valor` `NUMERIC(18,4)`, `texto`, `unidade`, `preliminar` (padrão `false`).
- `saude_financas` — dinheiro e índice legal: `indicador`, `lugar`, `recorte`, `periodo`, `valor` `NUMERIC(18,2)`, `percentual` `NUMERIC(7,2)`.
- Views `saude_valores_publicados` e `saude_financas_publicadas` (só a coleta apontada por `publicacoes`).
- `id_externo`: `lugar:recorte:indicador:periodo` (`4211702::indice_saude:2024`).
- Sem rede nem etapa (diferente da Educação).

## Vocabulário

- `lugar`: `4211702` Orleans, `rs42015` Região de Saúde Carbonífera, `42` Santa Catarina, `1` Brasil. O prefixo `rs` separa a região do código de microrregião `42015` do IBGE. Lugar entra só quando a fonte publica o agregado: nenhuma soma ou média de municípios é feita aqui.
- `periodo`: `AAAA` no ano; `AAAA-MM` na competência mensal (APS, leitos). Sem dado: `valor` nulo, nunca zero.
- `coletas.ano`: o exercício no dinheiro (SIOPS, FNS, SICONFI), lote por ano; o ano da coleta no TabNet do DATASUS e no relatório da APS, cujo lote traz a série inteira, como no IBGE.

## Fontes e consultas

| id     | fonte     | chave                     | tabela           |
| ------ | --------- | ------------------------- | ---------------- |
| 900109 | `ibge`    | `ibge_saude`              | `ibge_valores`   |
| 900203 | `siconfi` | `siconfi_saude`           | `saude_financas` |
| 900601 | `siops`   | `siops_demonstrativo`     | `saude_financas` |
| 900602 | `siops`   | `siops_indicadores`       | `saude_valores`  |
| 900701 | `datasus` | `datasus_nascimentos`     | `saude_valores`  |
| 900702 | `datasus` | `datasus_obitos_infantis` | `saude_valores`  |
| 900703 | `datasus` | `aps_cobertura`           | `saude_valores`  |
| 900704 | `datasus` | `cnes_equipes`            | `saude_valores`  |
| 900705 | `datasus` | `cnes_leitos`             | `saude_valores`  |
| 900706 | `datasus` | `sih_internacoes`         | `saude_valores`  |
| 900801 | `fns`     | `fns_repasses`            | `saude_financas` |
| 900901 | `ans`     | `ans_beneficiarios`       | `saude_valores`  |

O relatório da APS (`relatorioaps.saude.gov.br`) não é DATASUS, mas é do Ministério da Saúde e entra na fonte `datasus`.

## Pacote `packages/importadores/saude/` (`@orleans-em-dados/importador-saude`)

- `src/http.ts` — `ClienteHttp(fonte, transporte?, esperar?)`: `postarFormulario(url, corpo)` (resposta em latin1), `json(url)`, `textoLatin1(url)`. Repete 429, 5xx e erro de rede até 4 tentativas (2 s, 4 s, 8 s; o máximo é `{ tentativas }`, a espera para em 30 s). Erro de rede esgotado sai como `<FONTE>: sem conexão (<causa>) em <url sem a consulta>`, com o `code` do `cause` do Node (`UND_ERR_CONNECT_TIMEOUT`) ou o nome do erro (`TimeoutError`); o `fetch failed` puro escondia os dois.
- `src/tabnet.ts` — `ClienteTabnet(http).consultar(url, campos)` (POST com `formato=prn`), `lerTabnet(html)` → `{ cabecalho, linhas: { rotulo, valores }[], filtros, finaisAte }`, `ehPreliminar(tabela, ano)`, `numeroDoTabnet(celula, { tracoEhZero })`, `corpoLatin1(campos)`.
- `src/html.ts` — `linhasDaTabela(html)` (textos das células de cada `<tr>`), `textoLimpo`, `decodificarEntidades` (entidades do latin1 e numéricas).
- `test/support/http.ts` — `TransporteHttpFake` (guarda url, método, corpo e content-type), `EsperaFake`, `respostaLatin1`, `respostaJson`, `falhaHttp`. `test/support/tabnet.ts` — `paginaTabnet({ cabecalho, linhas, total, filtros, notas, legendaDoTraco })`, no formato da página real, com números fictícios.

- `src/linhas.ts` — `LinhaDeFinanca`, `LinhaDeValor`, `idExterno(lugar, recorte, indicador, periodo)` e os lugares (`ORLEANS`, `REGIAO_CARBONIFERA`, `SANTA_CATARINA`, `BRASIL`).
- `src/index.ts` — exporta os `criarImportador*`; o worker registra em `apps/worker/src/registro.ts`.

## SIOPS (`src/siops/`)

- `cliente.ts` — `SiopsClienteHttp`: `demonstrativo(ano)` (POST em `rel_LRF.php`, `cmbPeriodo=2` = 6º bimestre) e `indicadores(campos)` (TabNet). Porta `ClienteSiops`; fake em `test/support/siops-fake.ts`.
- `demonstrativo.ts` — `lerDemonstrativo(html)` → `{ layout, municipio, exercicio, itens, erros }` e `validarDemonstrativo(linhas)`. Fixture dos dois layouts em `test/support/siops.ts`.
- `importador.ts` — `criarImportadorSiops({ cliente? })`: agenda `0 7 * * *`, `anosDaRodada` como o SICONFI (último exercício e o anterior; o último muda em maio), histórico de 2013 em diante.
- `siops_demonstrativo` grava em `saude_financas` (recorte vazio salvo onde dito): `receita_impostos` (III), `indice_saude` (aplicado, com `percentual`), `minimo_exigido` (XVII, só desde 2020), `asps` por subfunção (`atencao_basica`, `hospitalar`, `profilatico`, `vigilancia_sanitaria`, `vigilancia_epidemiologica`, `alimentacao`, `outras`, `total`; só desde 2020), `transferencias_sus` (`total`, `uniao`, `estado`, `outros_municipios`, e `outras_receitas_sus` até 2019), `despesas_nao_computadas`, `despesa_total`. Despesa é a empenhada; receita, a realizada.
- Dois layouts: até 2019 (regra antiga, sem subfunções nem mínimo em reais; o valor é a última célula preenchida antes do percentual) e desde 2020. Linhas achadas pelo texto; o numeral romano é livre onde muda (transferências XXVIII em 2020, XXIX depois). As subfunções da ASPS são as de (IV) a (X): o bloco das não computadas repete os nomes com outra numeração.
- Coleta: município do cabeçalho ≠ Orleans, exercício ≠ pedido e linha-chave ausente são erro. `validar`: aplicado ÷ base a até 0,01 ponto do percentual (a fonte trunca, e o SICONFI arredonda), subfunções = total (XI), origens = total das transferências.

- `indicadores.ts` — `siops_indicadores` grava em `saude_valores`, por exercício (`indmunAA.dbf`): `despesa_por_habitante` (2.1, `reais`), `pessoal_na_despesa` (2.2), `transferencias_na_despesa` (3.1), `transferencias_na_receita` (1.3), `recursos_proprios` (3.2), em `%`. Lugares: Orleans (linha Ano, `SMunic-BR=4509`) e SC (linha UF, "Santa Catarina"). A linha "Total" por UF é o indicador recalculado sobre todos os municípios, sem o DF, e não rotulada Brasil: fica fora. Coluna desconhecida, ano ≠ exercício, filtro que não é Orleans e mais de uma linha de Orleans são erro da coleta.

## DATASUS (`src/datasus/`)

- `cliente.ts` — `DatasusClienteHttp`: `formulario(def)` (GET do `.def`) e `consultar(def, campos)` (TabNet `prn`), 10 tentativas: o TabNet recusa conexão em rajadas (timeout de conexão várias vezes seguidas no mesmo pedido), e 6 não bastaram na carga de 29/11/2026. Porta `ClienteDatasus`; fake em `test/support/datasus.ts` (`ClienteDatasusFake(formularios, tabela)`, `formularioTabnet`, `tabelaDeAnos`, `campo`, `filtroDoPedido`).
- `quadros.ts` — o motor: `lerFormulario(html)` (arquivos e filtros `S…`), `camposDoQuadro`, `coletarDoTabnet(cliente, declaracao)`, `normalizarDoTabnet`, `validarQuadros` (as partes de cada quadro fecham com o total do lugar e do ano), `slug`, `LUGARES_DO_DATASUS`. Uma consulta é uma `DeclaracaoDoTabnet`: bases por escopo (`estado`, `brasil`), linha (o tempo), incremento, quadros (`coluna` → prefixo do recorte), indicador, unidade, `primeiroAno`, `temPreliminar`.
- Lugares: Orleans pelo filtro `SMunicípio=176`, a região por `SRegião_de_Saúde_(CIR)=15`, SC sem filtro (as bases `…sc` são do estado), o Brasil noutra base (`…uf`). O rótulo do filtro na resposta tem de começar por `421170 ` ou `42015 `. Lugar sem linha fica de fora.
- Pede `zeradas=exibirlz` (o ano sem evento vem com zero), e só as linhas dos anos dos arquivos pedidos entram: com `zeradas`, o TabNet devolve todos os anos do domínio, desde 1981.
- `importador.ts` — `criarImportadorDatasus`: agenda `0 9 * * 1` (segunda, 9h); `anosDaRodada` é o ano corrente: o lote traz a série inteira. `anosDaCarga` é o mesmo ano corrente em cada consulta, para a subida do worker rodar o DATASUS uma vez depois do deploy.
- `datasus_nascimentos` (`nascimentos.ts`) — SINASC por residência da mãe, de 2013 em diante, `nascidos_vivos` em `pessoas`: recorte vazio é o total; `consultas:<categoria>`, `parto:<categoria>`, `idade:<faixa>`, `peso:<faixa>`, com a categoria como a fonte escreve, em slug (`consultas:7_ou_mais_consultas`, `parto:cesario`, `idade:15_a_19_anos`, `peso:1500_a_2499_g`, `…:ignorado`). Só entram as categorias com algum nascimento no período. O ano depois de "Dados finais disponíveis até" é `preliminar`; sem a nota, a coleta é recusada.

- `datasus_obitos_infantis` (`obitos.ts`) — SIM por residência (`inf10sc`, `inf10uf`), `obitos_infantis` em `pessoas`, recorte vazio, sem nenhum corte por sexo, raça ou causa (o coletor não pede). Ano com zero óbito vem `0` (as zeradas); ano pedido sem linha fica nulo. A taxa é conta da API.

- O motor também faz competência mensal (`tempo: 'mensal'`: a linha `2025/Set` vira `2025-09`, e a coleta pede dezembro de cada ano e a competência mais recente) e vários incrementos (`incremento` como lista: um recorte por coluna, sem total). Arquivo mensal com a linha anual (o SIH) pede todos os meses, e o período é o ano.
- `cnes_equipes`, `cnes_leitos`, `sih_internacoes` (`cnes-sih.ts`), de 2020 em diante, só nas bases de SC (Orleans, região, estado): `equipes` por `tipo:<tipo da equipe>` (o código e o nome em slug, `tipo:70_esf_equipe_de_saude_da_familia`) e o total, em `equipes`; `leitos` `existentes` e `sus` (`Qtd_existente`, `Qtd_SUS`), em `leitos`, com o SUS nunca acima dos existentes; `internacoes` de residentes (`nrsc`) por ano de processamento, em `internações`. A visão por local de internação não é pedida.
- `aps_cobertura` (`aps.ts`) — relatório da APS, `ClienteAps.cobertura(pedido)` (`ApsClienteHttp`, JSON de `relatorioaps-prd.saude.gov.br/cobertura/aps`, sem documentação: os parâmetros saíram do bundle da página, `unidadeGeografica` `MUNICIPIO|UF|BRASIL`, `coUf`, `coMunicipio`, `nuCompInicio`, `nuCompFim`). Não há região de saúde. De `202101` ao mês corrente (`agora` injetável): `aps_cobertura` (`%`, capacidade ÷ população, passa de 100% e é gravada como vem), `aps_capacidade`, `aps_populacao` (`pessoas`), `aps_equipes` `esf` e `eap` (EAP 20 + 30), por competência `AAAA-MM`. Linha de outro município é erro.

## ANS (`src/ans/`)

- `criarImportadorAns`: agenda `0 10 5 * *` (mensal); `anosDaCarga` é o ano corrente, para a subida do worker rodar a ANS depois do deploy. `ans_beneficiarios` lê o CSV da PDA 047 (uns 20 MB, latin1) em fluxo (`AnsClienteHttp.csv()`, `linhasDoTexto`) e soma, em inteiros, as linhas de Orleans (`CD_MUNICIPIO=421170`, por sexo e faixa): `beneficiarios` `assistencia_medica` e `odontologico`, em `pessoas`, no `periodo` do arquivo (só o ano corrente: não há histórico na PDA). Outros municípios nem entram no bruto; SC e o Brasil seriam soma de municípios e ficam de fora. `POPULACAO` vem zerada e não é lida. Coluna faltando e total ≠ médica + odontológico são erro.
- Primeira carga no banco de desenvolvimento em 29/11/2026 (`pnpm importar ans --ano 2026`): dois registros, o mesmo total de assistência médica da conferência à mão do importador. Até ela, `/api/saude/cuidado` dizia `ans_beneficiarios` em `faltando` e o bloco do plano ficava nulo.

## FNS (`src/fns/`)

- `cliente.ts` — `FnsClienteHttp.repasses(ano)`: JSON de `consultafns.saude.gov.br/recursos/consulta-consolidada/repasse-bloco` (`coMunicipioIbge=421170`, 6 dígitos). A resposta não repete o município. Fake em `test/support/fns.ts` (`respostaDoFns`, `grupoDoFns`, `ClienteFnsFake`).
- `importador.ts` — `criarImportadorFns`: agenda `0 8 * * *`; `anosDaRodada` corrente e anterior (caixa: o ano corrente muda); histórico de 2018 em diante. Antes de 2018 os blocos são os 5 antigos (Portaria 3.992/2017): a coleta lança.
- `fns_repasses` grava `repasse_fns` em `saude_financas`, `recorte` `<bloco>:<grupo>:<bruto|desconto|liquido>`; bloco `manutencao` (10) ou `estruturacao` (11), grupo `total` para o bloco. Grupos conhecidos têm nome curto (`atencao_primaria`, `mac`, `assistencia_farmaceutica`, `gestao_do_sus`, `vigilancia_em_saude`, `atencao_especializada`, `apoio_extraordinario`); grupo novo vira o nome sem acento (`coronavirus_covid_19`). Bloco de código desconhecido é erro.
- `validar`: grupos = bloco em cada medida; bruto − desconto = líquido. Regime de caixa, diferente do SIOPS (receita): os dois não se conferem.

## Armadilhas do TabNet

- O formulário e a resposta são latin1; o corpo vai codificado em latin1 (`SMunic%EDpio`), não em UTF-8.
- O município tem código interno, diferente do IBGE: `4509` no SIOPS (`SMunic-BR`), `176` no DATASUS de SC (`SMunicípio`). A Região de Saúde Carbonífera é `15` (`SRegião_de_Saúde_(CIR)`). O SIOPS não tem Região de Saúde.
- A linha "Total" é a média dos anos no SIOPS e a soma no DATASUS: é descartada na leitura.
- O cabeçalho vem com entidades HTML entre aspas (`"Sa&uacute;de"`): o `;` da entidade não separa célula.
- O traço é zero no DATASUS (a legenda diz "Dado numérico igual a 0"); sem a legenda, é sem dado.
- "Dados finais disponíveis até AAAA" nas notas: todo ano depois é preliminar. Sem a nota, `finaisAte` é nulo.
- Só http, e os servidores caem com frequência (conexão recusada por minutos): o cliente repete.

## Regras de negócio

- Índice de 15%: fonte preferida SIOPS; `conferido com o SICONFI` quando o valor aplicado do Anexo 14 é igual ao centavo e o percentual fica a até 0,01 ponto (o SIOPS trunca, o SICONFI arredonda). Regra em [conferencia.md](conferencia.md).
- Gasto (função 10 da DCA): conferido contra as 8 ações do FMS na Betha 57170 (`ACOES_DE_SAUDE`), de 2021 em diante.
- Fixtures do DATASUS e do IBGE: `datasusNascimentos({ nascidos })`, `datasusObitosInfantis({ obitos })`, `ibgeSaude({ taxas })`, no lote de 2026 com 2020 a 2025 (2025 preliminar); a taxa do IBGE de 2023 e 2024 é igual à conta.
- Fixtures: `packages/importadores/fixtures/src/saude.ts` (`SAUDE`, um gerador por consulta, anos `ANOS_DA_SAUDE`). `popularCenario({ saude: {} })` grava todas; sem a chave, nenhuma; `{ saude: { fns_repasses: null } }` deixa a consulta sem coleta.
- Dado pessoal: nenhum microdado no banco nem no git; nenhum corte com célula abaixo de 5; a lista de estabelecimentos do CNES não é publicada.
