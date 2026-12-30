import type { City, Customer } from './domain';
import type { Rec } from './storage.types';

const FORMAT = 'sabao-do-inga';
const KINDS = ['city', 'customer', 'card', 'product'];

export const encodeBackup = (records: Rec[]) =>
  JSON.stringify({ format: FORMAT, version: 1, records: records.map(({ dirty: _, ...r }) => r) });

// ---- Cópia em .vcf, como a dos contatos do celular ----

const FIELD = 'X-SABAO-DO-INGA';
const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\s*\n\s*/g, ' ').replace(/([;,])/g, '\\$1');

/**
 * Cada cliente é um contato, que qualquer agenda abre. A cópia completa (cartões, cidades e produtos) vai
 * no primeiro contato, em linhas que só este app lê e as agendas ignoram.
 */
export function encodeVcf(records: Rec[]): string {
  const alive = <R>(kind: string) => records.filter((r) => r.kind === kind && !r.deleted).map((r) => r.data as R);
  const cities = new Map(alive<City>('city').map((c) => [c.id, c.name]));
  // Só com letras sem acento, o arquivo não estraga se for aberto em outro alfabeto.
  const plain = encodeBackup(records).replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  const full = btoa(plain).match(/.{1,56}/g)!.map((part) => `${FIELD}:${part}`);
  const contacts = alive<Customer>('customer').map((c) => [
    `N:;${escape(c.name)};;;`,
    `FN:${escape(c.name)}`,
    ...(c.phone ? [`TEL;TYPE=CELL:${c.phone.replace(/\D/g, '')}`] : []),
    `ADR;TYPE=HOME:;;${escape([c.street, c.number].filter(Boolean).join(', '))};${escape(cities.get(c.cityId) ?? '')};;;`,
  ]);
  if (!contacts.length) contacts.push(['N:;Sabão do Ingá;;;', 'FN:Sabão do Ingá']);
  return contacts
    .flatMap((lines, i) => ['BEGIN:VCARD', 'VERSION:3.0', ...lines, ...(i ? [] : full), 'END:VCARD'])
    .map((line) => `${line}\r\n`).join('');
}

export const COPY_FOLDER = 'Sabão do Ingá';

/** O Android dá um endereço, e não um nome: ".../primary%3ADocuments%2FSab%C3%A3o%20do%20Ing%C3%A1/". */
export const isCopyFolder = (uri: string) =>
  decodeURIComponent(uri).normalize('NFC').replace(/\/+$/, '').split(/[/:]/).pop() === COPY_FOLDER;

/** Aceita o .vcf e também as cópias antigas, em .json. */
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
