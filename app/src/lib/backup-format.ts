import type { Rec } from './storage.types';

const FORMAT = 'sabao-do-inga';
const KINDS = ['city', 'customer', 'card', 'product'];

export const encodeBackup = (records: Rec[]) =>
  JSON.stringify({ format: FORMAT, version: 1, records: records.map(({ dirty: _, ...r }) => r) });

export const COPY_FOLDER = 'Sabão do Ingá';

/** O Android dá um endereço, e não um nome: ".../primary%3ADocuments%2FSab%C3%A3o%20do%20Ing%C3%A1/". */
export const isCopyFolder = (uri: string) =>
  decodeURIComponent(uri).normalize('NFC').replace(/\/+$/, '').split(/[/:]/).pop() === COPY_FOLDER;

/** As cópias das versões 1.0.8 a 1.0.10 eram .vcf, com os dados nestas linhas. Continuam abrindo. */
const FIELD = 'X-SABAO-DO-INGA';
function innerText(text: string): string {
  if (!/^\uFEFF?BEGIN:VCARD/i.test(text)) return text;
  return atob([...text.matchAll(new RegExp(`^${FIELD}:(\\S+)`, 'gm'))].map((m) => m[1]).join(''));
}

/** Devolve null quando o arquivo não é uma cópia deste app. */
export function decodeBackup(text: string): Omit<Rec, 'dirty'>[] | null {
  try {
    const file = JSON.parse(innerText(text));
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
