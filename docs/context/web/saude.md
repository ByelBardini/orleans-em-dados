# Dashboard — Caderno de Saúde

As abas de `apps/web/src/paginas/saude/` (`Resumo`, `Dinheiro`, `Cuidado`) e as contas de `apps/web/src/saude.ts`. Usa as peças de `apps/web/src/educacao/componentes.tsx` ([educacao.md](educacao.md)). A API está em [api/saude.md](../api/saude.md).

## Funções e utilitários

- `LUGARES_DA_SAUDE` (`educacao.ts`, tipo `LugarDaSerie`): Orleans, a Região de Saúde Carbonífera (`regiao`, classe `regiao`), SC e o Brasil, para o `SerieDoIdeb` da Saúde.
- `saude.ts`, sem DOM: `fraseDoMinimo(ano)` (aplicado em reais, o percentual sem casas supérfluas e o mínimo em reais, ou "o mínimo é 15%" até 2019, quando o SIOPS não publica o valor), `seloDoIndice(anos)` (`seloPorAnos('o SICONFI', …)`: os anos `conferido` no título, o resto em fonte única), `anosComDiferenca(anos)`, `fraseDaJanela(janela)` ("Entre A e B, N óbitos de menores de 1 ano em M nascidos vivos: X por mil nascidos."), `AVISO_DE_PRELIMINAR`.

## Regras de negócio

- Padrão das abas, o mesmo da Educação: `useApi('/api/saude/<aba>', saude<Aba>Schema)`, `CabecalhoDoCaderno` (`semLegenda`) sempre, `Estado` para carregando e erro, `disponivel: false` vira `.aviso` sem bloco nem CSV, bloco nulo some e o resto segue, "Baixar CSV ↓" para `/api/saude/<aba>.csv`. CSS em `<Aba>.css`, classes `saude-<aba>-…`.
- Dinheiro (`/saude/dinheiro`): seis blocos. "O mínimo de 15%" (`BarrasPorAno` com a linha "Mínimo da LC 141", selo `seloDoIndice`, frase do último ano, aviso em `<details>` com "Ver em Discrepâncias" nos anos com `diferenca`). "Quanto foi gasto com saúde" (selo `seloPorAnos('o Portal da Transparência', …)` pelos anos `conferido`; frase com o liquidado, o por morador e a participação; `Alternador` nominal × corrigido só com `inflacao`; subfunções do último ano). "De onde vem o dinheiro" (recursos próprios × outros recursos, e as transferências por origem à parte, em fonte única). "Comparado com Santa Catarina" (tabela dos indicadores do SIOPS). "Repasses do Fundo Nacional de Saúde" (por bloco e grupo; a nota diz regime de caixa, que não se soma ao SIOPS). "Em que o dinheiro foi gasto" (ações e naturezas; "O total confere com a função 10" só com `totalConferido`).
- Cuidado (`/saude/cuidado`): seis blocos. A comparação dos quatro lugares é uma tabela local da aba (`TabelaDosLugares`: Orleans, Região de Saúde Carbonífera, SC, Brasil; o lugar sem dado sai da linha; Orleans em negrito, nunca só pela cor), e não o `Comparacao` da Educação, que tem três lugares. Nascimentos mostram o último ano com dado final (o preliminar sai numa linha à parte, com o aviso escrito) e o número absoluto de Orleans ao lado do percentual. A mortalidade abre em 5 anos (`fraseDaJanela`, os lugares na mesma janela); "Por ano" mostra a série com óbitos, nascidos e taxa e diz que um óbito muda muito a taxa. O IBGE entra só na nota, como checagem. APS diz por escrito que passa de 100%; o plano escreve o divisor do IBGE.
- Resumo (`/saude`): seis `article` (`Cartao`: pergunta com o selo, número em vermelho, frase com o ano no corpo, "Ver <aba> →"). O mínimo leva `SELO_CONFERIDO_COM_O_SICONFI` no ano `conferido` e fonte única nos outros; o gasto, `SELO_CONFERIDO_COM_A_BETHA` no ano conferido; o resto, fonte única. A mortalidade é a janela de 5 anos, com o aviso escrito quando preliminar. Cartão sem dado some. CSS em `Resumo.css`, classes `saude-resumo-…`.

## Testes

- `test/support/saude.ts` — `dinheiro(trocas)`, `dinheiroIndisponivel()`, `anoDoIndice(ano, trocas)`, `cuidado(trocas)`, `cuidadoIndisponivel()`, `resumo(trocas)`, passando pelo schema. Specs em `test/paginas/saude/` e `test/saude.spec.ts`.
