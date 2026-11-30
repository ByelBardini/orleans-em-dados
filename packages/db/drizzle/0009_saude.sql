CREATE TABLE "saude_financas" (
	"coleta_id" bigint NOT NULL,
	"id_externo" text NOT NULL,
	"ano" smallint NOT NULL,
	"periodo" text NOT NULL,
	"indicador" text NOT NULL,
	"lugar" text NOT NULL,
	"recorte" text NOT NULL,
	"valor" numeric(18, 2),
	"percentual" numeric(7, 2),
	CONSTRAINT "saude_financas_pkey" PRIMARY KEY("coleta_id","id_externo")
);
--> statement-breakpoint
CREATE TABLE "saude_valores" (
	"coleta_id" bigint NOT NULL,
	"id_externo" text NOT NULL,
	"ano" smallint NOT NULL,
	"periodo" text NOT NULL,
	"indicador" text NOT NULL,
	"lugar" text NOT NULL,
	"recorte" text NOT NULL,
	"valor" numeric(18, 4),
	"texto" text,
	"unidade" text NOT NULL,
	"preliminar" boolean DEFAULT false NOT NULL,
	CONSTRAINT "saude_valores_pkey" PRIMARY KEY("coleta_id","id_externo")
);
--> statement-breakpoint
ALTER TABLE "saude_financas" ADD CONSTRAINT "saude_financas_coleta_id_fkey" FOREIGN KEY ("coleta_id") REFERENCES "public"."coletas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saude_valores" ADD CONSTRAINT "saude_valores_coleta_id_fkey" FOREIGN KEY ("coleta_id") REFERENCES "public"."coletas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE VIEW saude_valores_publicados AS
  SELECT v.* FROM saude_valores v
  JOIN publicacoes p ON p.coleta_id = v.coleta_id;
--> statement-breakpoint
CREATE VIEW saude_financas_publicadas AS
  SELECT f.* FROM saude_financas f
  JOIN publicacoes p ON p.coleta_id = f.coleta_id;
--> statement-breakpoint
INSERT INTO fontes (id, nome, url) VALUES
  ('siops', 'SIOPS — Ministério da Saúde', 'http://siops.datasus.gov.br/'),
  ('datasus', 'DATASUS — Ministério da Saúde', 'https://datasus.saude.gov.br/informacoes-de-saude-tabnet/'),
  ('fns', 'Fundo Nacional de Saúde', 'https://consultafns.saude.gov.br/'),
  ('ans', 'ANS — Agência Nacional de Saúde Suplementar', 'https://dadosabertos.ans.gov.br/');
--> statement-breakpoint
-- IDs internos: 900109 IBGE, 900203 SICONFI, 9006xx SIOPS, 9007xx DATASUS (TabNet e relatório da APS), 900801 FNS, 900901 ANS.
INSERT INTO consultas (id, fonte_id, chave, nome, url_origem, campo_filtro_ano, identificador_externo) VALUES
  (900109, 'ibge', 'ibge_saude', 'Mortalidade infantil (pesquisa 30279)',
   'https://servicodados.ibge.gov.br/api/docs/pesquisas?versao=1', 'periodos', '{"indicadores": ["30279"]}'),
  (900203, 'siconfi', 'siconfi_saude', 'RREO Anexo 14 — índice de saúde',
   'https://apidatalake.tesouro.gov.br/docs/siconfi/', 'an_exercicio', '{"anexo": "RREO-Anexo 14"}'),
  (900601, 'siops', 'siops_demonstrativo', 'Demonstrativo da LRF (LC 141), 6º bimestre',
   'http://siops.datasus.gov.br/rel_LRF.php', 'cmbAno', NULL),
  (900602, 'siops', 'siops_indicadores', 'Indicadores municipais (TabNet)',
   'http://siops-asp.datasus.gov.br/CGI/tabcgi.exe?SIOPS/serhist/municipio/mIndicadores.def', 'ano', NULL),
  (900701, 'datasus', 'datasus_nascimentos', 'SINASC: nascidos vivos',
   'http://tabnet.datasus.gov.br/cgi/tabcgi.exe?sinasc/cnv/nvsc.def', 'ano', NULL),
  (900702, 'datasus', 'datasus_obitos_infantis', 'SIM: óbitos de menores de 1 ano',
   'http://tabnet.datasus.gov.br/cgi/tabcgi.exe?sim/cnv/inf10sc.def', 'ano', NULL),
  (900703, 'datasus', 'aps_cobertura', 'Relatório da APS: cobertura da atenção primária',
   'https://relatorioaps.saude.gov.br/', 'competencia', NULL),
  (900704, 'datasus', 'cnes_equipes', 'CNES: equipes de saúde',
   'http://tabnet.datasus.gov.br/cgi/tabcgi.exe?cnes/cnv/equipesc.def', 'competencia', NULL),
  (900705, 'datasus', 'cnes_leitos', 'CNES: leitos de internação',
   'http://tabnet.datasus.gov.br/cgi/tabcgi.exe?cnes/cnv/leiintsc.def', 'competencia', NULL),
  (900706, 'datasus', 'sih_internacoes', 'SIH: internações de residentes',
   'http://tabnet.datasus.gov.br/cgi/tabcgi.exe?sih/cnv/nrsc.def', 'ano', NULL),
  (900801, 'fns', 'fns_repasses', 'Repasses fundo a fundo por bloco',
   'https://consultafns.saude.gov.br/', 'ano', NULL),
  (900901, 'ans', 'ans_beneficiarios', 'Beneficiários de planos de saúde',
   'https://dadosabertos.ans.gov.br/FTP/PDA/taxa_de_cobertura_de_planos_de_saude-047/', 'ano', NULL);
