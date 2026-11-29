# Dashboard — Caderno de Saúde

As abas de `apps/web/src/paginas/saude/` (`Resumo`, `Dinheiro`, `Cuidado`) e as contas de `apps/web/src/saude.ts`. Usa as peças de `apps/web/src/educacao/componentes.tsx` ([educacao.md](educacao.md)). A API está em [api/saude.md](../api/saude.md).

## Funções e utilitários

- `saude.ts`, sem DOM: `fraseDoMinimo(ano)` (aplicado em reais, o percentual sem casas supérfluas e o mínimo em reais, ou "o mínimo é 15%" até 2019, quando o SIOPS não publica o valor), `seloDoIndice(anos)` (`seloPorAnos('o SICONFI', …)`: os anos `conferido` no título, o resto em fonte única), `anosComDiferenca(anos)`.

## Regras de negócio

- Padrão das abas, o mesmo da Educação: `useApi('/api/saude/<aba>', saude<Aba>Schema)`, `CabecalhoDoCaderno` (`semLegenda`) sempre, `Estado` para carregando e erro, `disponivel: false` vira `.aviso` sem bloco nem CSV, bloco nulo some e o resto segue, "Baixar CSV ↓" para `/api/saude/<aba>.csv`. CSS em `<Aba>.css`, classes `saude-<aba>-…`.
- Dinheiro (`/saude/dinheiro`): seis blocos. "O mínimo de 15%" (`BarrasPorAno` com a linha "Mínimo da LC 141", selo `seloDoIndice`, frase do último ano, aviso em `<details>` com "Ver em Discrepâncias" nos anos com `diferenca`). "Quanto foi gasto com saúde" (selo `seloPorAnos('o Portal da Transparência', …)` pelos anos `conferido`; frase com o liquidado, o por morador e a participação; `Alternador` nominal × corrigido só com `inflacao`; subfunções do último ano). "De onde vem o dinheiro" (recursos próprios × outros recursos, e as transferências por origem à parte, em fonte única). "Comparado com Santa Catarina" (tabela dos indicadores do SIOPS). "Repasses do Fundo Nacional de Saúde" (por bloco e grupo; a nota diz regime de caixa, que não se soma ao SIOPS). "Em que o dinheiro foi gasto" (ações e naturezas; "O total confere com a função 10" só com `totalConferido`).
- Resumo e Cuidado são esqueletos com o cabeçalho até as rotas deles existirem.

## Testes

- `test/support/saude.ts` — `dinheiro(trocas)`, `dinheiroIndisponivel()`, `anoDoIndice(ano, trocas)`, passando pelo schema. Specs em `test/paginas/saude/` e `test/saude.spec.ts`.
