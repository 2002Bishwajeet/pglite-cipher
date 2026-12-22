// Copyright 2026 Bishwajeet Parhi
// SPDX-License-Identifier: Apache-2.0
import { vi } from 'vitest';
import type { IndexedDbBackend } from '../../src/backend/indexeddb.ts';

let n = 0;
export const freshName = (): string => `t${String(++n)}-${Math.random().toString(36).slice(2)}`;

/** Drops the backend's connection the way a browser does: closed, then a close event. */
export const dropConnection = async (b: IndexedDbBackend): Promise<void> => {
  const spy = vi.spyOn(IDBDatabase.prototype, 'transaction');
  await b.count();
  const db = spy.mock.contexts[0] as IDBDatabase;
  spy.mockRestore();
  db.close();
  db.onclose?.(new Event('close'));
};
