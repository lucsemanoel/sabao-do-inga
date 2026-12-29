import { useMemo } from 'react';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import {
  byName, openEntries, SEED_PRODUCTS, toISO,
  type Card, type City, type Customer, type Product,
} from './domain';
import { demoRecords } from './demo';
import { eraseDeleted, hasLeftovers } from './records';
import * as storage from './storage';
import type { Kind, Rec } from './storage.types';

type DataOf = { city: City; customer: Customer; card: Card; product: Product };
export type Write = { [K in Kind]: { kind: K; data: DataOf[K]; deleted?: boolean } }[Kind];

const keyOf = (r: { kind: Kind; id: string }) => `${r.kind}/${r.id}`;

type State = {
  records: Map<string, Rec>;
  today: string;
  demo: boolean;
  reminderHour: number;
};

/** Os produtos iniciais têm data 1: qualquer preço alterado, neste ou em outro aparelho, vale mais. */
const seeds = (): Rec[] =>
  SEED_PRODUCTS.map((p) => ({ kind: 'product', id: p.id, data: p, updatedAt: 1, deleted: false, dirty: true }));

function initial(): State {
  let list = storage.loadRecords();
  if (!list.length) {
    list = seeds();
    storage.saveRecords(list);
  }
  // Versões antigas guardavam os dados do que foi excluído: apaga e avisa o servidor.
  const leftovers = list.filter(hasLeftovers);
  if (leftovers.length) {
    const erased = leftovers.map((r) => ({ ...eraseDeleted(r), dirty: true, updatedAt: r.updatedAt + 1 }));
    storage.saveRecords(erased);
    list = [...list.filter((r) => !hasLeftovers(r)), ...erased];
  }
  return {
    records: new Map(list.map((r) => [keyOf(r), r])),
    today: toISO(new Date()),
    demo: storage.getMeta('demo') === '1',
    reminderHour: Number(storage.getMeta('reminderHour') ?? 7),
  };
}

export const useStore = create<State>(initial);

const put = (changes: Rec[]) => {
  if (!changes.length) return;
  const list = changes.map(eraseDeleted);
  storage.saveRecords(list);
  const records = new Map(useStore.getState().records);
  for (const r of list) records.set(keyOf(r), r);
  useStore.setState({ records });
};

/** Grava no aparelho na hora. O envio ao servidor acontece depois, quando houver internet. */
export function write(...writes: Write[]) {
  const { records } = useStore.getState();
  put(
    writes.map(({ kind, data, deleted = false }) => ({
      kind, id: data.id, data, deleted, dirty: true,
      updatedAt: Math.max(Date.now(), (records.get(`${kind}/${data.id}`)?.updatedAt ?? 0) + 1),
    })),
  );
}

export const newId = () => randomUUID();

export const refreshToday = () => {
  const today = toISO(new Date());
  if (today !== useStore.getState().today) useStore.setState({ today });
};

export function setReminderHour(reminderHour: number) {
  storage.setMeta('reminderHour', String(reminderHour));
  useStore.setState({ reminderHour });
}

const replaceAll = (list: Rec[], demo: boolean) => {
  storage.clearRecords();
  storage.saveRecords(list);
  storage.setMeta('demo', demo ? '1' : null);
  useStore.setState({ records: new Map(list.map((r) => [keyOf(r), r])), demo });
};
export const startDemo = () => replaceAll([...seeds(), ...demoRecords(useStore.getState().today)], true);
export const leaveDemo = () => replaceAll(seeds(), false);

/** Traz de volta o que está na cópia. O que foi cadastrado depois dela continua no app. */
export function restore(copy: Omit<Rec, 'dirty'>[]) {
  const { records } = useStore.getState();
  put(copy.map((r) => ({
    ...r, dirty: true, updatedAt: Math.max(Date.now(), (records.get(keyOf(r))?.updatedAt ?? 0) + 1),
  })));
}

// ---- Usado pela sincronização ----

export const dirtyRecords = () => [...useStore.getState().records.values()].filter((r) => r.dirty);

export function markSent(sent: Rec[]) {
  const { records } = useStore.getState();
  // Se o cartão mudou enquanto era enviado, continua pendente.
  put(sent.filter((r) => records.get(keyOf(r)) === r).map((r) => ({ ...r, dirty: false })));
}

export function applyRemote(changes: Omit<Rec, 'dirty'>[]) {
  const { records } = useStore.getState();
  put(
    changes
      .filter((c) => c.updatedAt > (records.get(keyOf(c))?.updatedAt ?? 0))
      .map((c) => ({ ...c, dirty: false })),
  );
}

// ---- Leitura ----

function listOf<K extends Kind>(records: Map<string, Rec>, kind: K): DataOf[K][] {
  const out: DataOf[K][] = [];
  for (const r of records.values()) if (r.kind === kind && !r.deleted) out.push(r.data as DataOf[K]);
  return out;
}

const mapById = <T extends { id: string }>(list: T[]) => new Map(list.map((i) => [i.id, i]));

function derive(records: Map<string, Rec>) {
  const cities = listOf(records, 'city').sort(byName);
  const customers = listOf(records, 'customer').sort(byName);
  const cards = listOf(records, 'card').sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));
  const cityById = mapById(cities);
  const customerById = mapById(customers);
  return {
    cities, customers, cards, cityById, customerById,
    cardById: mapById(cards),
    products: listOf(records, 'product').sort((a, b) => a.order - b.order),
    open: openEntries(cards, customerById, cityById),
  };
}

// Todas as telas usam as mesmas listas; só recalcula quando os registros mudam.
let cache: { records: Map<string, Rec>; value: ReturnType<typeof derive> } | null = null;
export function getData(records = useStore.getState().records) {
  if (cache?.records !== records) cache = { records, value: derive(records) };
  return cache!.value;
}
export function useData() {
  const records = useStore((s) => s.records);
  return useMemo(() => getData(records), [records]);
}
export const useToday = () => useStore((s) => s.today);
