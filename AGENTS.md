# AGENTS.md — Orleans em Dados

Dashboard público, rastreável, com dados de receitas e despesas do município de Orleans/SC, coletados do Portal da Transparência Betha e conferidos contra o Farol TCE-SC, mais a despesa por função do SICONFI, os indicadores do IBGE, o caderno de Educação (INEP, SIOPE, MEC, IBGE, SICONFI) e o caderno de Saúde (SIOPS, DATASUS, relatório da APS, FNS, ANS, SICONFI). A especificação do produto e das fontes é `docs/ESPECIFICACAO_TECNICA.md`; a metodologia pública, `docs/METODOLOGIA.md`.

## Stack

- Node.js ≥ 22.12, pnpm (versão no `packageManager`), PostgreSQL 17 (`docker-compose.yml`, porta 5433).
- TypeScript 6 strict em todos os workspaces (`tsconfig.base.json`, tsx).
- `apps/api`: Fastify, SQL em texto pelo `pg`, resposta validada pelos schemas Zod de `packages/contracts`. Serve também o build do web, com o head de cada página, o `sitemap.xml`, o `robots.txt` e o `llms.txt`; `qrcode` (só aqui) desenha o QR do Pix do apoio.
- `packages/db`: Drizzle para esquema, migrações e gravação. `apps/worker`: pg-boss.
- `packages/importadores/educacao`: `exceljs` só como devDependency, para os extratores; não vai para API nem worker.
- `apps/web`: React 19 + Vite 6, TSX, CSS próprio em `styles.css`, fontes em `public/fonts` (sem Google Fonts), páginas por caminho pela History API (sem roteador) e carregadas sob demanda (`React.lazy`); testes de componente com Testing Library + jsdom.
- Qualidade: Vitest 5 (`vitest.config.ts`, um projeto por workspace), ESLint flat (`eslint.config.js`), Prettier (`.prettierrc.json`, largura 120).

## Layout do repositório

- `packages/db/` — esquema Drizzle, migrações (`drizzle/`), conexão e a conferência Betha × TCE-SC.
- `packages/contracts/` — valores do domínio, schemas Zod compartilhados e o catálogo das páginas (`paginas.ts`: caminho, título, descrição e fontes de cada uma).
- `packages/importadores/nucleo`, `betha/`, `tcesc/`, `ibge/`, `siconfi/`, `educacao/` — contrato e executor dos importadores, e um importador por fonte. `educacao/` traz INEP, SIOPE e MEC, os extratores e a guarda de dados pessoais; não tem agenda. `saude/` traz SIOPS, DATASUS (TabNet e relatório da APS), FNS e ANS, um importador por fonte, com o cliente HTTP, o leitor do TabNet e o de tabela HTML comuns.
- `apps/worker/` — agendador (pg-boss) e CLI dos importadores.
- `apps/api/src/` — API REST que lê só as coletas publicadas.
- `apps/web/src/` — dashboard.
- `docs/` — especificação, metodologia, fontes, dicionário de dados; `docs/context/` (contexto para agentes), `docs/plans/` (planos), `docs/screens/` (mockups HTML), `docs/educacao/` (fontes e indicadores do caderno de Educação, sem dados pessoais: `snapshots/`, o que o sistema carrega; `curados/`, o transcrito à mão; `extratos/`, a referência da primeira carga).
- `Dockerfile`, `docker-compose.prod.yml` — a imagem e os serviços de produção no Coolify (migração, site com API e build do web, worker); o Postgres é recurso à parte. Passo a passo em `docs/DEPLOY.md`.
- `docs/marca/` — os SVG de origem do favicon, do ícone e da imagem de compartilhamento (`og.png`).
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `LICENCA-DO-CONTEUDO.md` (CC BY 4.0 para textos e dados; o `LICENSE` MIT é do código); `.github/ISSUE_TEMPLATE/` (bug, dado divergente, sugestão), `.github/pull_request_template.md`, `.github/dependabot.yml`; `.editorconfig`, `.nvmrc`.
- `examples/` — snapshots fictícios no formato dos reais. `data/` — snapshots reais opcionais, fora do git.

## Contexto por área (`docs/context/`)

Leia o hub da área antes de abrir fonte. O driver do `/testar` indica qual (`leia antes:`).

| Área         | Arquivo                                           | Cobre                                                 |
| ------------ | ------------------------------------------------- | ----------------------------------------------------- |
| Banco        | [`db.md`](docs/context/db.md)                     | tabelas, migrações, publicação por ponteiro           |
| Conferência  | [`conferencia.md`](docs/context/conferencia.md)   | regras da conferência Betha × TCE-SC                  |
| Importadores | [`importadores.md`](docs/context/importadores.md) | contrato do importador, executor, execuções           |
| Betha        | [`betha.md`](docs/context/betha.md)               | consultas, cliente, paginação e normalização da Betha |
| TCE-SC       | [`tcesc.md`](docs/context/tcesc.md)               | sessão Qlik, cubos e normalização do Farol TCE-SC     |
| IBGE         | [`ibge.md`](docs/context/ibge.md)                 | tabelas, variáveis e símbolos dos agregados do IBGE   |
| SICONFI      | [`siconfi.md`](docs/context/siconfi.md)           | DCA Anexo I-E, formato de conta, prazo de entrega     |
| Contratos    | [`contracts.md`](docs/context/contracts.md)       | dinheiro, exercício, rubrica, schemas e páginas       |
| API          | [`api.md`](docs/context/api.md)                   | rotas, CSV, site servido (head, sitemap), apoio       |
| Educação     | [`educacao.md`](docs/context/educacao.md)         | modelo, indicadores gravados, extratores, snapshots   |
| Saúde        | [`saude.md`](docs/context/saude.md)               | modelo, vocabulário, fontes e consultas da Saúde      |
| Dashboard    | [`web.md`](docs/context/web.md)                   | páginas, rotas, componentes, formatação, selos        |

## Testes

- Specs em `<workspace>/test/` espelhando a raiz das fontes (`src/`); integração em `<workspace>/test/integration/`.
- `describe`/`it`/`expect` importados de `vitest` (sem globals); import relativo com extensão.
- `pnpm test` roda os unit de todos os workspaces, sem banco; `pnpm exec vitest run <spec>` isola um spec; `--project @orleans-em-dados/<workspace>` filtra pelo `name` do pacote.
- `pnpm test:integracao` roda `*/test/integration/` no projeto `integracao`, contra o Postgres descartável (`pnpm db:teste` sobe na porta 5434, `pnpm db:teste:parar` derruba). O esquema é recriado a cada rodada; a porta 5433 (`pnpm db:subir`, coletas reais) é recusada.
- Antes de fechar: `pnpm test && pnpm lint`. Todo teste nasce pelo `/testar`.
- CI (`.github/workflows/testes.yml`, em PR e push na `main`): fragmentos em paralelo, cada um só quando o que cobre mudou. `estatico` (lint, formato, tipos; sempre), `unit-servidor` (`pnpm test:servidor`), `unit-web` (`pnpm test:web`), `integracao` (`pnpm test:integracao apps/` e `packages/`, um Postgres por fragmento) e `imagem` (constrói o `Dockerfile`, migra um Postgres vazio e confere `/api/saude` e a página). Dependência nova entre áreas pede ajuste nos filtros do job `mudancas`.

## Comandos

- `pnpm db:subir`, `pnpm db:migrar`, `pnpm db:exemplos`, `pnpm dev` (API em 3000, web em 5173). Em produção, `WEB_DIST` faz a API servir o build do web; `SITE_URL` (endereço público: canonical, prévia das redes, sitemap), `GOOGLE_SITE_VERIFICATION` (opcional), `CLOUDFLARE_ANALYTICS_TOKEN` (opcional: o contador de acessos do Cloudflare Web Analytics, sem cookie) e `PIX_CHAVE`, `PIX_NOME`, `PIX_CIDADE` (o Pix da página Apoiar; sem a chave, ela não existe) são do serviço `site`; o worker lê `ANOS_DE_HISTORICO` e `HISTORICO_PAUSA_MS`.
- `pnpm importar <betha|tcesc|ibge|siconfi|siops|datasus|fns|ans> --ano 2025 [--consulta <chave>] [--json]`, `pnpm importar --arquivo <snapshot.json>`, `pnpm conferir --ano 2025`, `pnpm worker`.
- `pnpm extrair educacao <inep|siope|enem|superior> --origem <pasta> [--de-extratos] [--destino <pasta>]`, `pnpm extrair educacao mec`, `pnpm extrair educacao varrer --origem <pasta>`: geram os snapshots em `docs/educacao/snapshots/`, sem banco; `varrer` procura dados pessoais neles e tem de dizer 0 achados. A carga é `pnpm importar --arquivo`.
- Argumento vai direto depois do script: `pnpm importar betha --ano 2025`. O pnpm repassa `--` literalmente e o `parseArgs` da CLI trataria o resto como posicional.

## Regras que valem para tudo

- Dinheiro é `NUMERIC(18,2)` no banco e soma em centavos inteiros no JS; nunca somar `number` de ponto flutuante.
- Rubrica e natureza são texto (zeros à esquerda).
- Não somar visões diferentes da mesma execução (57140 × 57170, receita × despesa).
- Diferença entre fontes nunca é rotulada como irregularidade.
- O painel só exibe como número principal o conferido ou a fonte única rotulada; o resto vai para a seção Discrepâncias. Na capa, o rótulo fica nas páginas de cada área: ela segue a mesma regra, sem selo. Na interface, "conferido com...", nunca "validado".
- Credor pessoa física: nada de dado real em fixture, log ou commit; `data/`, `.env`, `*.har` e planilhas ficam fora do git.
