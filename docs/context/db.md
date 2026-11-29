# Banco de dados

Esquema PostgreSQL, migrações e conexão. Vive em `packages/db/` (pacote `@orleans-em-dados/db`).

## Estrutura

- `packages/db/src/index.ts` — `pool` (`pg.Pool`, máx. 5), `db` (Drizzle), `transacao(fn)` (BEGIN/COMMIT/ROLLBACK) e `tabelas` (o esquema).
- `packages/db/src/schema.ts` — todas as tabelas em Drizzle; fonte das migrações novas. As views `*_publicadas` existem só no SQL.
- `packages/db/src/migrar.ts` — `migrar(url)`; `pnpm db:migrar` chama com `DATABASE_URL`.
- `packages/db/drizzle/` — migrações. `0000_baseline.sql` é o conteúdo de `migrations/001` + `002`, com o catálogo inicial (fontes, consultas, entidades, unidades do TCE).
- `packages/db/migrations/` — SQLs originais; não rodam mais, servem ao teste de equivalência.
- `packages/db/src/conferencia/` — a conferência Betha × TCE-SC (ver [conferencia.md](conferencia.md)).

## Contrato (tabelas)

- `fontes`, `consultas` — catálogo. `consultas.id` é o id da consulta Betha (`57153`, `57140`, `57170`) ou um id interno: `9000xx` TCE-SC (o UUID do app Qlik fica em `identificador_externo`), `9001xx` IBGE, `9002xx` SICONFI, `9003xx` INEP, `9004xx` SIOPE, `900501` MEC, `9006xx` SIOPS, `9007xx` DATASUS (TabNet e relatório da APS), `900801` FNS, `900901` ANS. `consultas.chave` (`receitas`, `empenhos`, `despesas`, `tcesc_receitas`, `tcesc_empenhos`, `ibge_populacao`, `ibge_censo`, `ibge_pib`, `siconfi_funcoes`) é como o código se refere a cada uma. `fontes.id` é igual ao id do importador (`importacoes.dao.ts` depende disso).
- `entidades` — chave `codigo_betha` (segmento do meio do id Betha: `728` Prefeitura, `319` FMS, `2473` SAMAE, `320` Fundação Ambiental), com `status_mapeamento` `inferido`/`confirmado`.
- `unidades_tce` — UG do TCE-SC → `entidade_betha`; a Câmara (`1864`) não tem entidade Betha.
- `coletas` — uma por execução de coleta (consulta × ano), com `status` `totalizador_conciliado` | `rejeitado` | `exemplo`, contagens, `erros` e `hash_payload`.
- `totais_fonte` — totalizador da fonte × soma calculada, por campo.
- `registros_brutos` — payload original de cada registro (`JSONB`), por coleta.
- `execucoes` — cada execução de importador × ano: status, contagens, erro, `detalhes` por consulta.
- `publicacoes` — ponteiro (consulta, ano) → coleta exibida. Trocar o ponteiro é publicar.
- Normalizadas, por coleta: `receitas` (57153), `empenhos` (57140), `despesas` (57170), `tcesc_receitas` (900001), `tcesc_empenhos` (900002), `ibge_valores` (900101 a 900104), `siconfi_funcoes` (900201). Views `*_publicadas` (`ibge_valores_publicados`, `empenhos_publicados`) juntam com `publicacoes`.
- `coletas.ano` é o exercício, salvo no IBGE, em que é o ano da coleta: o lote traz a série inteira, o `periodo` de cada linha é o ano de referência e a API lê o lote publicado de maior ano.
- `ibge_valores` — `localidade` é o código do IBGE (`4211702` Orleans, `42` Santa Catarina, `1` Brasil). `valor` `NUMERIC(18,3)` (contagem, área, mil reais), `NULL` quando o SIDRA traz símbolo, guardado em `simbolo`. `categoria` vazia quando a tabela não tem classificação.
- `educacao_valores`, `educacao_financas` — o caderno de Educação, migrações `0004` e `0005`; modelo e indicadores em [educacao.md](educacao.md).
- `saude_valores`, `saude_financas` — o caderno de Saúde, migração `0009` (com as views e o catálogo das fontes `siops`, `datasus`, `fns`, `ans`); modelo em [saude.md](saude.md).
- `0006_ipca` só registra a consulta `ibge_ipca` (900108), gravada em `ibge_valores`.
- `0008_nome_da_fonte` troca o nome da fonte `betha` para `Portal da Transparência — Orleans/SC`: é o que o rodapé "Fonte: ..." mostra. O id `betha` fica.
- `receitas.natureza` e `receitas.deducao` (`0007`) — colunas geradas (`generatedAlwaysAs`, `STORED`) da `rubrica`: rubrica de 15 dígitos com `4`/`9` na frente (a Betha até 2019) perde a classe, e `9` é dedução; o resto sai igual, com `deducao = false`. Valem para coleta já gravada, sem recoleta; `rubrica` segue como a fonte publica. Escrita direta é recusada. Índice `(coleta_id, natureza)`.
- `siconfi_funcoes` — `etapa` `empenhado`, `liquidado`, `pago`, `rp_nao_processados`, `rp_processados`; `tipo` `total` (sem `funcao_codigo`), `funcao`, `subfuncao` (`10.301` ou `FU12`).

## Funções e utilitários

- `transacao(fn)` (`packages/db/src/index.ts`) — passa o cliente da transação para `fn`; desfaz tudo se `fn` lançar.

## Regras de arquitetura

- Mudança de banco: edita `src/schema.ts`, roda `pnpm --filter @orleans-em-dados/db gerar` e revisa o SQL em `drizzle/`. Catálogo (fontes, consultas) entra por `INSERT` à mão no SQL gerado.
- Banco antigo (tabela `migracoes` com as duas migrações originais) recebe a baseline como aplicada, sem DDL. Só parte delas: `migrar` recusa citando o que falta.
- Nomes de restrição e índice em `schema.ts` são os que o Postgres deu às migrações originais: `migracoes.spec.ts` compara o catálogo de três bancos (migrado, SQL original, DDL gerada do `schema.ts`). Coluna ou índice novo em tabela original entra em `COLUNAS_NOVAS`/`INDICES_NOVOS` do spec.
- Migração escrita à mão (ou editada) vai sem BOM: o `Set-Content -Encoding utf8` do PowerShell 5.1 grava BOM e o Postgres recusa o arquivo.

## Regras de negócio

- Só coleta `totalizador_conciliado` é publicada; `rejeitado` fica gravada para análise. `exemplo` só é publicada se não houver dado real para o ano (regra em `publicar`, `packages/importadores/nucleo/src/lotes.dao.ts`).
- Valor monetário é `NUMERIC(18,2)`; rubrica e natureza são texto (zeros à esquerda).

## Testes

- `packages/db/test/support/banco.ts` — `garantirBancoDescartavel(url)` (recusa a porta 5433), `recriarBanco()` (derruba o esquema e migra; é o `globalSetup` do projeto `integracao`) e `criarBancoTemporario(nome)`, para spec que precisa de banco próprio. `URL_TESTE` (porta 5434) mora em `url.ts`.

## Armadilhas

- O `.desc()` do Drizzle gera `DESC NULLS LAST`; para reproduzir um índice `DESC` puro é `.desc().nullsFirst()`.
- `URL_PADRAO` em `packages/db/src/index.ts`: sem `DATABASE_URL`, conecta no banco de desenvolvimento (porta 5433, coletas reais). O projeto `integracao` do Vitest define a URL descartável e `setup-integracao.js` recusa a 5433 antes do primeiro `import` do pacote.
- `NUMERIC` é lido como `number` (`setTypeParser`): somas exatas se fazem no SQL ou em centavos inteiros, nunca somando os `number` em JS.
- Receita conferida usa `receitas.valor_arrecadado_mes` por mês; a soma de cada fonte é do Postgres, e a separação em centavos no JS (`conferencia.bo.ts`). `dadosConferidos(ano)` lê, nunca grava.
- `conferencia(ano)` devolve `geradoEm: new Date()`: duas chamadas nunca são iguais. Comparação de resposta ignora ou fixa esse campo.
- `receitas.valor_arrecadado_ate_mes` é acumulado: nunca somar entre meses. `receitas.mes` é inferido do sufixo `_N` do id (semântica não confirmada).
- `empenhos.numero` não é único (repete entre entidades e, em 2025, dentro do SAMAE). `valor_liquidado` `NULL` é "não informado", diferente de zero.
