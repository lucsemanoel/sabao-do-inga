// Versão do navegador, usada para testar o app no computador.
import type { Rec } from './storage.types';

const KEY = 'fiado:records';
const read = (): Rec[] => JSON.parse(localStorage.getItem(KEY) ?? '[]');

export const loadRecords = read;
export const saveRecords = (records: Rec[]) => {
  const all = new Map(read().map((r) => [`${r.kind}/${r.id}`, r]));
  for (const r of records) all.set(`${r.kind}/${r.id}`, r);
  localStorage.setItem(KEY, JSON.stringify([...all.values()]));
};
export const clearRecords = () => localStorage.removeItem(KEY);

export const getMeta = (key: string) => localStorage.getItem(`fiado:meta:${key}`);
export const setMeta = (key: string, value: string | null) =>
  value === null ? localStorage.removeItem(`fiado:meta:${key}`) : localStorage.setItem(`fiado:meta:${key}`, value);

export const getToken = () => getMeta('token');
export const setToken = (token: string | null) => setMeta('token', token);
