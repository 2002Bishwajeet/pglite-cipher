// Copyright 2026 Bishwajeet Parhi
// SPDX-License-Identifier: Apache-2.0
// PostgreSQL 18 (PGlite 0.5) on this package, next to the installed PGlite, and the frozen v1 store, which it wrote.
import type { PGlite } from '@electric-sql/pglite';
import { PGlite as PGlite18, type PGliteOptions } from 'pglite-0.5';
import type { RecordKey } from '../../src/backend/backend.ts';
import type { EncryptedFs } from '../../src/encryptedFs.ts';
import { importKek } from '../../src/format/keys.ts';
import { inBrowser } from './helpers.ts';
import { decodeRecords } from './recordFile.ts';

/** The two engines' types are unrelated to TypeScript (private fields), hence the casts. */
export const openPg18 = async (fs: EncryptedFs): Promise<PGlite> =>
  (await PGlite18.create({ fs: fs as unknown as NonNullable<PGliteOptions['fs']> })) as unknown as PGlite;

/** The published test key: the bytes 0x00, 0x01, …, 0x1f. */
export const referenceKey = (): Promise<CryptoKey> => importKek(Uint8Array.from({ length: 32 }, (_, i) => i));

export async function referenceRecords(): Promise<Map<RecordKey, Uint8Array>> {
  const url = new URL('../fixtures/v1-reference/records.bin', import.meta.url);
  if (inBrowser) return decodeRecords(new Uint8Array(await (await fetch(url)).arrayBuffer()));
  const name = 'node:fs/promises';
  const { readFile } = (await import(/* @vite-ignore */ name)) as typeof import('node:fs/promises');
  return decodeRecords(new Uint8Array(await readFile(url)));
}
