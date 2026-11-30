# Saúde: propostas escolhidas

Os quatro HTML são as propostas escolhidas em 29/11/2026 no canvas "Saúde: propostas de tela", que tem também as que ficaram de fora. São base, não lei: a tela usa os componentes e o CSS do projeto.

| Arquivo                 | Tela                                                  |
| ----------------------- | ----------------------------------------------------- |
| `Resumo-A.dc.html`      | `/saude`: manchete do mínimo e lista das perguntas    |
| `Comparado-B.dc.html`   | `/saude/dinheiro`, "Comparado com Santa Catarina"     |
| `Nascimentos-A.dc.html` | `/saude/cuidado`, bloco de Nascimentos                |
| `Cuidado-A.dc.html`     | `/saude/cuidado` inteira (Nascimentos vem do arquivo acima) |

O que mudou em relação aos HTML na implementação:

- Os lugares não são tracejados nem pontilhados: Orleans em vermelho, região, SC e Brasil em cinzas de claridade diferente, com o nome no fim da linha. O tracejado é lido como dado provisório, e o preliminar já é a faixa sombreada, com o aviso escrito.
- O Cuidado fica só com a faixa de números no topo, sem o índice lateral "Nesta página".
- A atenção primária tem um ponto por ano (a última competência de cada ano), e não mês a mês.
- A frase do Comparado sai do último ano, gerada dos dados, e não escrita à mão.
- O ano em curso das internações usa a mesma faixa do preliminar.
- Todo número tem o próprio selo.

Os números dos HTML são os do banco de desenvolvimento em 29/11/2026. Os arquivos pedem o `support.js` do canvas para abrir: aqui servem de referência de leitura.
