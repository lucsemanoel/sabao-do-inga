import type { Rec } from './storage.types';

const FORMAT = 'sabao-do-inga';
const KINDS = ['city', 'customer', 'card', 'product'];

export const encodeBackup = (records: Rec[]) =>
  JSON.stringify({ format: FORMAT, version: 1, records: records.map(({ dirty: _, ...r }) => r) });

/** Devolve null quando o arquivo não é uma cópia deste app. */
export function decodeBackup(text: string): Omit<Rec, 'dirty'>[] | null {
  try {
    const file = JSON.parse(text);
    if (file?.format !== FORMAT || file.version !== 1 || !Array.isArray(file.records)) return null;
    const ok = file.records.every(
      (r: Rec) =>
        KINDS.includes(r?.kind) && typeof r.id === 'string' && !!r.data && typeof r.data === 'object' &&
        typeof r.deleted === 'boolean' && (r.data as { id?: string }).id === r.id,
    );
    return ok ? file.records : null;
  } catch {
    return null;
  }
}
