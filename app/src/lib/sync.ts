import { create } from 'zustand';
import * as storage from './storage';
import type { Rec } from './storage.types';
import { applyRemote, dirtyRecords, leaveDemo, markSent, useStore } from './store';

type SyncState = {
  account: { url: string; login: string } | null;
  status: 'idle' | 'syncing' | 'offline' | 'error';
  error: string | null;
  lastSync: number | null;
};

const savedAccount = storage.getMeta('account');
export const useSync = create<SyncState>(() => ({
  account: savedAccount && storage.getToken() ? JSON.parse(savedAccount) : null,
  status: 'idle',
  error: null,
  lastSync: Number(storage.getMeta('lastSync')) || null,
}));

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function post<T>(url: string, path: string, body: unknown, token?: string | null): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new HttpError(res.status, json.error ?? json.message ?? 'O servidor não respondeu direito.');
    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

const BATCH = 200;
type SyncResponse = { cursor: number; more: boolean; changes: Omit<Rec, 'dirty'>[] };

let running: Promise<void> | null = null;
/** Envia o que está pendente e busca as novidades. Pode ser chamada a qualquer hora, mesmo sem internet. */
export function syncNow(): Promise<void> {
  running ??= run().finally(() => (running = null));
  return running;
}

async function run() {
  const { account } = useSync.getState();
  const token = storage.getToken();
  if (!account || !token || useStore.getState().demo) return;
  useSync.setState({ status: 'syncing', error: null });
  try {
    for (;;) {
      const batch = dirtyRecords().slice(0, BATCH);
      const res = await post<SyncResponse>(account.url, '/sincronizar', {
        cursor: Number(storage.getMeta('cursor') ?? 0),
        changes: batch.map(({ dirty: _, ...change }) => change),
      }, token);
      markSent(batch);
      applyRemote(res.changes);
      storage.setMeta('cursor', String(res.cursor));
      if (!res.more && !dirtyRecords().length) break;
    }
    const lastSync = Date.now();
    storage.setMeta('lastSync', String(lastSync));
    useSync.setState({ status: 'idle', lastSync });
  } catch (error) {
    if (!(error instanceof HttpError)) return useSync.setState({ status: 'offline' });
    if (error.status === 401) {
      storage.setToken(null);
      useSync.setState({ account: null });
    }
    useSync.setState({ status: 'error', error: error.message });
  }
}

/** Devolve uma mensagem de erro, ou null se deu certo. */
export async function signIn(rawUrl: string, login: string, password: string): Promise<string | null> {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  const url = /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  let session: { token: string; userId: string };
  try {
    session = await post(url, '/entrar', { login, password });
  } catch (error) {
    return error instanceof HttpError ? error.message : 'Não achei o servidor. Confira o endereço e a internet.';
  }
  const owner = `${url}|${session.userId}`;
  const previous = storage.getMeta('owner');
  if (previous && previous !== owner)
    return 'Este celular já tem os dados de outra conta. Entre com a mesma conta de antes.';
  if (useStore.getState().demo) leaveDemo();
  storage.setMeta('owner', owner);
  storage.setToken(session.token);
  const account = { url, login: login.trim() };
  storage.setMeta('account', JSON.stringify(account));
  useSync.setState({ account, error: null });
  await syncNow();
  return null;
}

/** Os dados continuam no aparelho. */
export async function signOut() {
  const { account } = useSync.getState();
  const token = storage.getToken();
  storage.setToken(null);
  useSync.setState({ account: null, status: 'idle', error: null });
  if (account && token) await post(account.url, '/sair', {}, token).catch(() => {});
}

/** Sincroniza alguns segundos depois da última alteração, e a cada 5 minutos com o app aberto. */
export function startAutoSync() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = useStore.subscribe((state, before) => {
    if (state.records === before.records || !dirtyRecords().length) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 3000);
  });
  const interval = setInterval(syncNow, 5 * 60_000);
  void syncNow();
  return () => {
    unsubscribe();
    clearTimeout(timer);
    clearInterval(interval);
  };
}
