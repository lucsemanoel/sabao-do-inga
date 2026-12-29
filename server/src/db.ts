import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

export type Change = {
  kind: string;
  id: string;
  data: unknown;
  updatedAt: number;
  deleted: boolean;
};

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      login TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    -- seq cresce a cada gravação: o celular guarda o último que viu e pede só o que veio depois.
    CREATE TABLE IF NOT EXISTS records (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted INTEGER NOT NULL,
      UNIQUE (user_id, kind, id)
    );
    CREATE INDEX IF NOT EXISTS records_pull ON records (user_id, seq);
    -- Versões antigas guardavam os dados do que foi excluído.
    UPDATE records SET data = json_object('id', id) WHERE deleted = 1 AND data <> json_object('id', id);
    PRAGMA wal_checkpoint(TRUNCATE);
  `);

  const hashPassword = (password: string, salt: string) => scryptSync(password, salt, 64);

  return {
    close: () => db.close(),

    /** Cria o usuário ou troca a senha se ele já existir (e derruba os aparelhos conectados). */
    setUser(login: string, password: string) {
      const salt = randomBytes(16).toString('hex');
      const hash = hashPassword(password, salt).toString('hex');
      const key = login.trim().toLowerCase();
      db.prepare(
        `INSERT INTO users (id, login, salt, hash) VALUES (?, ?, ?, ?)
         ON CONFLICT (login) DO UPDATE SET salt = excluded.salt, hash = excluded.hash`,
      ).run(randomUUID(), key, salt, hash);
      db.prepare('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE login = ?)').run(key);
    },

    login(login: string, password: string) {
      const user = db
        .prepare('SELECT id, salt, hash FROM users WHERE login = ?')
        .get(login.trim().toLowerCase()) as { id: string; salt: string; hash: string } | undefined;
      // Calcula o hash mesmo sem usuário, para o tempo de resposta não revelar quais logins existem.
      const candidate = hashPassword(password, user?.salt ?? 'sem-usuario');
      if (!user || !timingSafeEqual(candidate, Buffer.from(user.hash, 'hex'))) return null;
      const token = randomBytes(32).toString('base64url');
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha256(token), user.id, Date.now());
      return { token, userId: user.id };
    },

    logout(token: string) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    },

    userFromToken(token: string) {
      const row = db.prepare('SELECT user_id FROM sessions WHERE token_hash = ?').get(sha256(token));
      return (row?.user_id as string | undefined) ?? null;
    },

    /** Grava o que veio do celular. Se os dois lados mudaram, vale a alteração mais recente. */
    push(userId: string, changes: Change[]) {
      const find = db.prepare('SELECT updated_at FROM records WHERE user_id = ? AND kind = ? AND id = ?');
      // REPLACE apaga e insere de novo, e assim o registro ganha um seq novo.
      const put = db.prepare(
        `INSERT OR REPLACE INTO records (user_id, kind, id, data, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, ?)`,
      );
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const c of changes) {
          const current = find.get(userId, c.kind, c.id) as { updated_at: number } | undefined;
          if (current && current.updated_at >= c.updatedAt) continue;
          // Do que foi excluído só fica o id, mesmo que o aparelho mande mais que isso.
          const data = c.deleted ? { id: c.id } : c.data;
          put.run(userId, c.kind, c.id, JSON.stringify(data), c.updatedAt, c.deleted ? 1 : 0);
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      // Esvazia o arquivo auxiliar do SQLite, onde ainda estaria a versão anterior.
      if (changes.some((c) => c.deleted)) db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    },

    pull(userId: string, cursor: number, limit: number) {
      const rows = db
        .prepare('SELECT * FROM records WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?')
        .all(userId, cursor, limit + 1) as {
        seq: number; kind: string; id: string; data: string; updated_at: number; deleted: number;
      }[];
      const page = rows.slice(0, limit);
      return {
        cursor: page.at(-1)?.seq ?? cursor,
        more: rows.length > limit,
        changes: page.map((r): Change => ({
          kind: r.kind,
          id: r.id,
          data: JSON.parse(r.data),
          updatedAt: r.updated_at,
          deleted: r.deleted === 1,
        })),
      };
    },
  };
}

export type Db = ReturnType<typeof openDb>;
