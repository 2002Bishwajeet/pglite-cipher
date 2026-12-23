// Copyright 2026 Bishwajeet Parhi
// SPDX-License-Identifier: Apache-2.0
// Upgrading the Postgres major (docs/usage.md): PostgreSQL 19 refuses a PostgreSQL 18 store without changing it, and pg_dump moves the data.
import { PGlite } from '@electric-sql/pglite';
import { pgDump } from '@electric-sql/pglite-tools/pg_dump';
import { describe, expect, it } from 'vitest';
import { MemoryBackend } from '../../src/backend/memory.ts';
import { EncryptedFs } from '../../src/encryptedFs.ts';
import { newKey, records, restore, sameRecords, shared } from './helpers.ts';
import { openPg18, referenceKey, referenceRecords } from './pg18.ts';

const major = async (pg: PGlite) => (await pg.query<{ v: string }>(`SELECT split_part(current_setting('server_version'), '.', 1) AS v`)).rows[0]?.v;

describe('upgrading from PostgreSQL 18 to 19', () => {
  it('refuses the v1 reference store, leaves every record as it was, and PostgreSQL 18 still opens it', async () => {
    const recs = await referenceRecords();
    const backend = shared(await restore(recs));
    const open = async () => new EncryptedFs({ backend, key: await referenceKey(), mode: 'open' });
    await expect(PGlite.create({ fs: await open() })).rejects.toThrow('PGlite failed to initialize properly');
    expect(sameRecords(await records(backend), recs)).toBe(true);
    const pg = await openPg18(await open());
    expect((await pg.query('SELECT id FROM reference')).rows).toEqual([{ id: 1 }]);
    await pg.close();
  }, 120_000);

  it('moves a store with pg_dump: the same rows after a reopen, and the sequence goes on', async () => {
    const key = await newKey();
    const from = shared(new MemoryBackend());
    const to = shared(new MemoryBackend());
    const rows = async (pg: PGlite) => (await pg.query('SELECT * FROM notes ORDER BY id')).rows;

    const old = await openPg18(new EncryptedFs({ backend: from, key, mode: 'create' }));
    expect(await major(old)).toBe('18');
    await old.exec(`
      CREATE TABLE notes (
        id serial PRIMARY KEY, title text NOT NULL, meta jsonb, data bytea, at timestamptz DEFAULT now(),
        words tsvector GENERATED ALWAYS AS (to_tsvector('simple', title)) STORED
      );
      CREATE INDEX ON notes USING gin (words);
      INSERT INTO notes (title, meta, data)
        SELECT 'Nöte ' || i || E' it''s\\n🍍', jsonb_build_object('n', i), decode(repeat('00ff10', 1000), 'hex') FROM generate_series(1, 500) i;
    `);
    const before = await rows(old);
    expect(before.length).toBe(500);
    const sql = await (await pgDump({ pg: old })).text();
    await old.close();

    const restored = await PGlite.create({ fs: new EncryptedFs({ backend: to, key, mode: 'create' }) });
    await restored.transaction((tx) => tx.exec(sql));
    await restored.close();

    const pg = await PGlite.create({ fs: new EncryptedFs({ backend: to, key, mode: 'open' }) });
    expect(await major(pg)).toBe('19');
    expect(await rows(pg)).toEqual(before);
    expect((await pg.query(`INSERT INTO notes (title) VALUES ('new') RETURNING id`)).rows).toEqual([{ id: 501 }]);
    await pg.close();
  }, 180_000);
});
