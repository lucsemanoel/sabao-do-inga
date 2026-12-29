import { openDatabaseSync } from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import type { Kind, Rec } from './storage.types';

const db = openDatabaseSync('fiado.db');
db.execSync(`
  PRAGMA journal_mode = WAL;
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS records (
    kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
    updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL, dirty INTEGER NOT NULL,
    PRIMARY KEY (kind, id)
  );
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

type Row = { kind: Kind; id: string; data: string; updated_at: number; deleted: number; dirty: number };

export const loadRecords = (): Rec[] =>
  db.getAllSync<Row>('SELECT * FROM records').map((r) => ({
    kind: r.kind, id: r.id, data: JSON.parse(r.data),
    updatedAt: r.updated_at, deleted: r.deleted === 1, dirty: r.dirty === 1,
  }));

/** Tudo ou nada: se o celular desligar no meio, não fica cartão pela metade. */
export const saveRecords = (records: Rec[]) => {
  db.withTransactionSync(() => {
    for (const r of records)
      db.runSync(
        'INSERT OR REPLACE INTO records VALUES (?, ?, ?, ?, ?, ?)',
        r.kind, r.id, JSON.stringify(r.data), r.updatedAt, r.deleted ? 1 : 0, r.dirty ? 1 : 0,
      );
  });
  if (records.some((r) => r.deleted)) flushErased();
};

/** O SQLite guarda a versão anterior em um arquivo auxiliar; isto o esvazia. */
const flushErased = () => db.getAllSync('PRAGMA wal_checkpoint(TRUNCATE)');

export const clearRecords = () => {
  db.execSync('DELETE FROM records');
  flushErased();
};

export const getMeta = (key: string) =>
  db.getFirstSync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key)?.value ?? null;
export const setMeta = (key: string, value: string | null) => {
  if (value === null) db.runSync('DELETE FROM meta WHERE key = ?', key);
  else db.runSync('INSERT OR REPLACE INTO meta VALUES (?, ?)', key, value);
};

export const getToken = () => SecureStore.getItem('token');
export const setToken = (token: string | null) =>
  token ? SecureStore.setItem('token', token) : void SecureStore.deleteItemAsync('token');
