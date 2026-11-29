import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/index';

const NASCIMENTOS = 900701;
const DEMONSTRATIVO = 900601;

async function novaColeta(consultaId: number, ano: number): Promise<number> {
  const { rows } = await pool.query(
    `INSERT INTO coletas (consulta_id, ano, filtro, iniciado_em, finalizado_em, origem, status,
                          total_hits, capturados, ids_unicos, hash_payload)
     VALUES ($1, $2, '{}', now(), now(), 'arquivo', 'totalizador_conciliado', 1, 1, 1, 'hash')
     RETURNING id`,
    [consultaId, ano],
  );
  return rows[0].id;
}

const publicar = (consultaId: number, ano: number, coletaId: number) =>
  pool.query(
    `INSERT INTO publicacoes (consulta_id, ano, coleta_id) VALUES ($1, $2, $3)
     ON CONFLICT (consulta_id, ano) DO UPDATE SET coleta_id = EXCLUDED.coleta_id`,
    [consultaId, ano, coletaId],
  );

function inserirValor(
  coletaId: number,
  { idExterno = '4211702::nascidos_vivos:2024', valor = '325' as string | null } = {},
) {
  return pool.query(
    `INSERT INTO saude_valores (coleta_id, id_externo, ano, periodo, indicador, lugar, recorte, valor, texto, unidade)
     VALUES ($1, $2, 2026, '2024', 'nascidos_vivos', '4211702', '', $3, NULL, 'pessoas')`,
    [coletaId, idExterno, valor],
  );
}

function inserirFinanca(coletaId: number, { valor = '1234.56' as string | null, percentual = '22.64' } = {}) {
  return pool.query(
    `INSERT INTO saude_financas (coleta_id, id_externo, ano, periodo, indicador, lugar, recorte, valor, percentual)
     VALUES ($1, '4211702::indice_saude:2024', 2024, '2024', 'indice_saude', '4211702', '', $2, $3)`,
    [coletaId, valor, percentual],
  );
}

beforeEach(async () => {
  await pool.query(`TRUNCATE publicacoes, coletas CASCADE`);
});

afterAll(() => pool.end());

describe('catálogo das fontes de saúde', () => {
  it('SIOPS, DATASUS, FNS e ANS usam o id do importador como id da fonte', async () => {
    const { rows } = await pool.query(
      `SELECT id FROM fontes WHERE id IN ('siops', 'datasus', 'fns', 'ans') ORDER BY id`,
    );

    expect(rows.map((f) => f.id)).toEqual(['ans', 'datasus', 'fns', 'siops']);
  });

  it.each([
    [900109, 'ibge', 'ibge_saude'],
    [900203, 'siconfi', 'siconfi_saude'],
    [900601, 'siops', 'siops_demonstrativo'],
    [900602, 'siops', 'siops_indicadores'],
    [900701, 'datasus', 'datasus_nascimentos'],
    [900702, 'datasus', 'datasus_obitos_infantis'],
    [900703, 'datasus', 'aps_cobertura'],
    [900704, 'datasus', 'cnes_equipes'],
    [900705, 'datasus', 'cnes_leitos'],
    [900706, 'datasus', 'sih_internacoes'],
    [900801, 'fns', 'fns_repasses'],
    [900901, 'ans', 'ans_beneficiarios'],
  ])('a consulta %i é de %s, com a chave %s', async (id, fonte, chave) => {
    const { rows } = await pool.query(`SELECT fonte_id, chave FROM consultas WHERE id = $1`, [id]);

    expect(rows).toEqual([{ fonte_id: fonte, chave }]);
  });

  it('consulta de uma fonte que não existe é recusada', async () => {
    await expect(
      pool.query(
        `INSERT INTO consultas (id, fonte_id, chave, nome, url_origem, campo_filtro_ano)
         VALUES (900699, 'siops_inexistente', 'x', 'x', 'https://x', 'ano')`,
      ),
    ).rejects.toThrow(/foreign key/);
  });
});

describe('saude_valores', () => {
  it('com duas coletas da mesma consulta e ano, a view devolve só as linhas da publicada', async () => {
    const antiga = await novaColeta(NASCIMENTOS, 2026);
    const nova = await novaColeta(NASCIMENTOS, 2026);
    await inserirValor(antiga, { valor: '999' });
    await inserirValor(nova, { valor: '325' });
    await publicar(NASCIMENTOS, 2026, nova);

    const { rows } = await pool.query(`SELECT coleta_id, valor FROM saude_valores_publicados`);

    expect(rows).toEqual([{ coleta_id: nova, valor: 325 }]);
  });

  it('valor nulo é lido como nulo, e preliminar começa falso', async () => {
    const coleta = await novaColeta(NASCIMENTOS, 2026);
    await inserirValor(coleta, { valor: null });

    const { rows } = await pool.query(`SELECT valor, preliminar FROM saude_valores WHERE coleta_id = $1`, [coleta]);

    expect(rows).toEqual([{ valor: null, preliminar: false }]);
  });

  it('id_externo repetido na mesma coleta é recusado', async () => {
    const coleta = await novaColeta(NASCIMENTOS, 2026);
    await inserirValor(coleta);

    await expect(inserirValor(coleta)).rejects.toThrow(/saude_valores_pkey/);
  });

  it('apagar a coleta apaga as linhas dela', async () => {
    const coleta = await novaColeta(NASCIMENTOS, 2026);
    await inserirValor(coleta);

    await pool.query(`DELETE FROM coletas WHERE id = $1`, [coleta]);

    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM saude_valores`);
    expect(rows[0].n).toBe(0);
  });
});

describe('saude_financas', () => {
  it('guarda dinheiro e percentual exatos, com duas casas', async () => {
    const coleta = await novaColeta(DEMONSTRATIVO, 2024);
    await inserirFinanca(coleta, { valor: '20342844.14', percentual: '22.64' });

    const { rows } = await pool.query(
      `SELECT valor::text AS valor, percentual::text AS percentual FROM saude_financas WHERE coleta_id = $1`,
      [coleta],
    );

    expect(rows).toEqual([{ valor: '20342844.14', percentual: '22.64' }]);
  });

  it('com duas coletas, a view devolve só as linhas da publicada', async () => {
    const antiga = await novaColeta(DEMONSTRATIVO, 2024);
    const nova = await novaColeta(DEMONSTRATIVO, 2024);
    await inserirFinanca(antiga, { valor: '1.00' });
    await inserirFinanca(nova, { valor: '2.00' });
    await publicar(DEMONSTRATIVO, 2024, nova);

    const { rows } = await pool.query(`SELECT valor FROM saude_financas_publicadas`);

    expect(rows).toEqual([{ valor: 2 }]);
  });

  it('valor nulo fica nulo, nunca zero', async () => {
    const coleta = await novaColeta(DEMONSTRATIVO, 2024);
    await inserirFinanca(coleta, { valor: null });

    const { rows } = await pool.query(`SELECT valor FROM saude_financas WHERE coleta_id = $1`, [coleta]);

    expect(rows).toEqual([{ valor: null }]);
  });

  it('id_externo repetido na mesma coleta é recusado', async () => {
    const coleta = await novaColeta(DEMONSTRATIVO, 2024);
    await inserirFinanca(coleta);

    await expect(inserirFinanca(coleta)).rejects.toThrow(/saude_financas_pkey/);
  });
});
