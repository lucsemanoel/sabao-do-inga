import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { openDb, type Db } from '../src/db.ts';

let db: Db;
let app: FastifyInstance;

beforeEach(async () => {
  db = openDb(':memory:');
  db.setUser('Henrique', 'senha-de-teste');
  db.setUser('outro', 'outra-senha-1');
  app = await buildApp(db);
});
afterEach(async () => {
  await app.close();
  db.close();
});

const enter = async (login = 'henrique', password = 'senha-de-teste') =>
  app.inject({ method: 'POST', url: '/entrar', payload: { login, password } });
const tokenFor = async (login?: string, password?: string) => (await enter(login, password)).json().token as string;
const sync = (token: string, cursor: number, changes: unknown[] = []) =>
  app.inject({
    method: 'POST', url: '/sincronizar',
    headers: { authorization: `Bearer ${token}` }, payload: { cursor, changes },
  });
const change = (id: string, name: string, updatedAt: number, deleted = false) =>
  ({ kind: 'city', id, data: { name }, updatedAt, deleted });

test('senha errada e usuário inexistente recebem 401', async () => {
  assert.equal((await enter('henrique', 'errada')).statusCode, 401);
  assert.equal((await enter('ninguem', 'errada')).statusCode, 401);
});

test('sem token não sincroniza', async () => {
  assert.equal((await sync('invalido', 0)).statusCode, 401);
});

test('o segundo aparelho recebe o que o primeiro enviou', async () => {
  await sync(await tokenFor(), 0, [change('a', 'Ingá', 10)]);
  const body = (await sync(await tokenFor(), 0)).json();
  assert.deepEqual(body.changes, [change('a', 'Ingá', 10)]);
  assert.equal(body.more, false);
});

test('vale a alteração mais recente, em qualquer ordem de chegada', async () => {
  const token = await tokenFor();
  const first = (await sync(token, 0, [change('a', 'novo', 20)])).json();
  const late = (await sync(token, 0, [change('a', 'velho', 10)])).json();
  assert.equal(late.changes[0].data.name, 'novo');
  const update = (await sync(token, first.cursor, [change('a', 'mais novo', 30)])).json();
  assert.equal(update.changes[0].data.name, 'mais novo');
});

test('exclusão chega ao outro aparelho', async () => {
  const token = await tokenFor();
  const { cursor } = (await sync(token, 0, [change('a', 'Ingá', 10)])).json();
  await sync(token, cursor, [change('a', 'Ingá', 11, true)]);
  assert.equal((await sync(token, cursor)).json().changes[0].deleted, true);
});

test('um usuário não vê nem altera dados de outro', async () => {
  const other = await tokenFor('outro', 'outra-senha-1');
  await sync(await tokenFor(), 0, [change('a', 'Ingá', 10)]);
  assert.deepEqual((await sync(other, 0)).json().changes, []);
  await sync(other, 0, [change('a', 'invasão', 99)]);
  assert.equal((await sync(await tokenFor(), 0)).json().changes[0].data.name, 'Ingá');
});

test('pagina quando há muita coisa', async () => {
  const token = await tokenFor();
  const many = (from: number) => Array.from({ length: 400 }, (_, i) => change(`c${from + i}`, 'x', 1));
  await sync(token, 0, many(0));
  await sync(token, 0, many(400));
  const one = (await sync(token, 0)).json();
  const two = (await sync(token, one.cursor)).json();
  assert.deepEqual([one.changes.length, one.more, two.changes.length, two.more], [500, true, 300, false]);
});

test('sair e trocar a senha derrubam o acesso', async () => {
  const token = await tokenFor();
  await app.inject({ method: 'POST', url: '/sair', headers: { authorization: `Bearer ${token}` } });
  assert.equal((await sync(token, 0)).statusCode, 401);
  const second = await tokenFor();
  db.setUser('henrique', 'senha-trocada');
  assert.equal((await sync(second, 0)).statusCode, 401);
});

test('recusa dados fora do formato', async () => {
  const token = await tokenFor();
  assert.equal((await sync(token, 0, [{ ...change('a', 'x', 1), kind: 'users' }])).statusCode, 400);
});

test('excluir apaga os dados até do arquivo do banco', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fiado-'));
  const file = openDb(join(dir, 'd.sqlite'));
  try {
    file.setUser('ana', 'senha-de-teste');
    const { userId } = file.login('ana', 'senha-de-teste')!;
    const data = { id: 'u', cpf: '987.654.321-00' };
    const onDisk = () => readdirSync(dir).some((f) => readFileSync(join(dir, f)).includes('987.654.321-00'));
    file.push(userId, [{ kind: 'customer', id: 'u', data, updatedAt: 1, deleted: false }]);
    assert.equal(onDisk(), true);
    file.push(userId, [{ kind: 'customer', id: 'u', data, updatedAt: 2, deleted: true }]);
    assert.deepEqual(file.pull(userId, 0, 10).changes[0]!.data, { id: 'u' });
    assert.equal(onDisk(), false);
  } finally {
    file.close();
    rmSync(dir, { recursive: true });
  }
});

test('ao abrir um banco antigo, limpa os dados do que já estava excluído', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fiado-'));
  const path = join(dir, 'd.sqlite');
  try {
    const before = openDb(path);
    before.setUser('ana', 'senha-de-teste');
    const { userId } = before.login('ana', 'senha-de-teste')!;
    before.push(userId, [
      { kind: 'customer', id: 'u', data: { id: 'u', cpf: '987.654.321-00' }, updatedAt: 1, deleted: false },
      { kind: 'customer', id: 'v', data: { id: 'v', name: 'Fica' }, updatedAt: 1, deleted: false },
    ]);
    before.close();
    const raw = new DatabaseSync(path);
    raw.exec("UPDATE records SET deleted = 1 WHERE id = 'u'");
    raw.close();

    const after = openDb(path);
    const changes = after.pull(userId, 0, 10).changes;
    const onDisk = readdirSync(dir).some((f) => readFileSync(join(dir, f)).includes('987.654.321-00'));
    after.close();
    assert.deepEqual(changes.map((c) => c.data), [{ id: 'u' }, { id: 'v', name: 'Fica' }]);
    assert.equal(onDisk, false);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
