# API — Caderno de Saúde

As rotas `/api/saude/<aba>` e o módulo `apps/api/src/modules/saude/`. `/api/saude`, sozinho, é o healthcheck do Coolify (`modules/servico/`, em [api.md](../api.md)). O modelo dos dados está em [saude.md](../saude.md).

## Contrato

- `GET /api/saude/dinheiro` — sem `ano`, sempre `200`, `valores: 'nominais'`, só exercício encerrado (`ano < ano corrente`). `indice` (`anos[]` com `percentual` e `aplicado` do SIOPS, `minimo` 15, `minimoExigido` e `receitaImpostos` do demonstrativo, `siconfi` do Anexo 14 e `conferencia` de `conferirIndiceSaude`: `conferido`, `diferenca`, `sem_siconfi`, `sem_siops`; os anos são os de qualquer das duas fontes). `gasto` (DCA, função 10: `empenhado`, `liquidado`, `pago`, `conferencia` de `conferirGastoSaude`, `divisor` de `populacaoDoAno`, `porMorador` e `participacao` no liquidado, `subfuncoes[]` com o percentual da função, `corrigido`, `crescimentoReal`; ano sem a função 10 fica fora). `deOndeVem` (do demonstrativo: `despesaTotal`, `proprios` = o aplicado, `outrosRecursos` = as não computadas, e `transferencias` por origem, `outras` = municípios + outras receitas do SUS em centavos; a receita não se soma à despesa). `indicadores` (TabNet do SIOPS: Orleans e SC). `fns` (`blocos[]` com `grupos[]` do maior líquido ao menor). `acoes` (`ACOES_DE_SAUDE` na Betha 57170, por ação e natureza, `totalConferido`; nulo sem nenhuma ação). `inflacao` nula sem `ibge_ipca`, que não entra em `faltando`. `faltando`: `siops_demonstrativo`, `siconfi_saude`, `siops_indicadores`, `fns_repasses`, `siconfi_funcoes`.
- `GET /api/saude/dinheiro.csv` — formato longo, `Indicador;Lugar;Recorte;Ano;Valor;Unidade;Preliminar;Fonte`; o SICONFI em linhas próprias (`indice_saude_siconfi`, `indice_saude_siconfi_aplicado`), e, com o IPCA, `gasto_saude_reais_de_<ano-base>`. Subfunção, origem, bloco do FNS, ação e natureza ficam em `Recorte`.
- `GET /api/saude/discrepancias` — sem `ano` e sem CSV, sempre `200`. `grupos[]`, só os com caso, cada um com `fonteA`/`fonteB` (`coluna`, `lado`, `nome`, `url`) e `casos[]` (`a`, `b`, `diferenca` em módulo, `maior`, `nota`): `indices` (SIOPS × `siconfi_saude`, só quando `conferirIndiceSaude` diz `diferenca`; valor igual com percentual além de 0,01 ponto sai sem diferença, com nota), `gasto` (função 10 × ações do FMS, um caso por etapa), `total` (`despesa_total` do SIOPS × função 10 empenhada, lado a lado), `mortalidade` (a taxa do SIM ÷ SINASC × o 30279 do IBGE, só nos anos com `conferirMortalidade` em `diferenca`; checagem, não conferência). Valor nulo de um lado: caso sem diferença, nota `Sem valor para comparar em uma das fontes.` (`NOTA_SEM_VALOR`). `disponivel: false` só sem nenhuma das três consultas (`siops_demonstrativo`, `siconfi_saude`, `siconfi_funcoes`); `faltando` lista as que faltam.
- Paridade: `SAUDE` em `test/paridade/casos.ts` (dinheiro, CSV e discrepâncias), sobre o banco sem coleta de saúde.

## Estrutura

- `saude.routes.ts` — `ABAS` e `aba({ nome, schema, carregar, linhasDoCsv })`, como na Educação; `rotasDoCadernoDeSaude` registra `GET /api/saude/<nome>` e `<nome>.csv` (`saude-<nome>.csv`).
- `saude.comum.ts` — reexporta `lotesDeTodosOsAnos`, `lotesDeMaiorAno`, `faltandoDe`, `fonteDoLote` da Educação; `financasDaSaude(coletaIds)`, `valoresDaSaude(coletaIds)`; os lugares (`ORLEANS`, `REGIAO_CARBONIFERA`, `SANTA_CATARINA`, `BRASIL`, `NOME_DO_LUGAR`); `csvDeSaude`, `linhaDeOrleans`, `emPercentual` (uma casa por padrão).
- `discrepancias.service.ts` — `discrepanciasDaSaude()`.
- `dinheiro.service.ts` — `dinheiro()` e `linhasDoDinheiro(resposta)`; reaproveita `liquidadoDasAcoes` (educacao/dinheiro.dao), `corrigir`/`anoBase` (educacao/inflacao), `linhasDasFuncoes`/`totaisDasFuncoes` (funcoes.dao) e `populacaoPublicada`.

## Testes

- `test/integration/saude-dinheiro.spec.ts` — sobre `popularCenario({ saude: {}, siconfiFuncoes: [DCA com a função 10], despesas: [ações do FMS] })`; a DCA trocada acerta a linha de total, senão o lote é rejeitado.
