import { buildApp } from './app.ts';
import { openDb } from './db.ts';

const db = openDb(process.env.DB_PATH ?? 'dados.sqlite');
const app = await buildApp(db, {
  logger: true,
  // Só o navegador precisa disto; o app no celular funciona sem.
  origins: process.env.ORIGINS?.split(','),
});

await app.listen({ port: Number(process.env.PORT ?? 3333), host: process.env.HOST ?? '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    db.close();
    process.exit(0);
  });
}
