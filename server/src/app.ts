import Fastify, { type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import type { Change, Db } from './db.ts';

const PAGE = 500;

const loginSchema = {
  type: 'object',
  required: ['login', 'password'],
  properties: {
    login: { type: 'string', minLength: 1, maxLength: 200 },
    password: { type: 'string', minLength: 1, maxLength: 200 },
  },
};

const syncSchema = {
  type: 'object',
  required: ['cursor', 'changes'],
  properties: {
    cursor: { type: 'integer', minimum: 0 },
    changes: {
      type: 'array',
      maxItems: PAGE,
      items: {
        type: 'object',
        required: ['kind', 'id', 'data', 'updatedAt', 'deleted'],
        properties: {
          kind: { enum: ['city', 'customer', 'card', 'product'] },
          id: { type: 'string', minLength: 1, maxLength: 100 },
          data: { type: 'object', additionalProperties: true },
          updatedAt: { type: 'integer', minimum: 1 },
          deleted: { type: 'boolean' },
        },
      },
    },
  },
};

const tokenOf = (req: FastifyRequest) => req.headers.authorization?.replace(/^Bearer /, '') ?? '';

export async function buildApp(db: Db, options: { origins?: string[]; logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 5 * 1024 * 1024 });
  await app.register(cors, { origin: options.origins ?? false });
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  app.get('/saude', async () => ({ ok: true }));

  app.post<{ Body: { login: string; password: string } }>(
    '/entrar',
    { schema: { body: loginSchema }, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const session = db.login(req.body.login, req.body.password);
      return session ?? reply.code(401).send({ error: 'Usuário ou senha errados.' });
    },
  );

  app.post('/sair', async (req) => {
    db.logout(tokenOf(req));
    return { ok: true };
  });

  app.post<{ Body: { cursor: number; changes: Change[] } }>(
    '/sincronizar',
    { schema: { body: syncSchema } },
    async (req, reply) => {
      const userId = db.userFromToken(tokenOf(req));
      if (!userId) return reply.code(401).send({ error: 'Entre de novo na sua conta.' });
      db.push(userId, req.body.changes);
      return db.pull(userId, req.body.cursor, PAGE);
    },
  );

  return app;
}
