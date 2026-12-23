// Copyright 2026 Bishwajeet Parhi
// SPDX-License-Identifier: Apache-2.0
// The frozen format v1 reference store (test/fixtures/v1-reference): every later version must open it with the published test key.
import { describe, expect, it } from 'vitest';
import { EncryptedFs } from '../../src/encryptedFs.ts';
import { restore, shared } from './helpers.ts';
import { openPg18, referenceKey, referenceRecords } from './pg18.ts';

describe('the v1 reference store', () => {
  it('opens with the published test key and holds its known row', async () => {
    const fs = new EncryptedFs({ backend: shared(await restore(await referenceRecords())), key: await referenceKey(), mode: 'open' });
    const pg = await openPg18(fs);
    expect((await pg.query('SELECT id, note FROM reference')).rows).toEqual([{ id: 1, note: 'written by pglite-cipher format v1' }]);
    expect(fs.stats().gen).toBeGreaterThan(0);
    await pg.close();
  }, 120_000);
});
