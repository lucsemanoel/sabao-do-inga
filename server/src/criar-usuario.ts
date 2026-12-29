import { createInterface } from 'node:readline';
import { openDb } from './db.ts';

const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const ask = async (question: string): Promise<string> => {
  process.stdout.write(question);
  return (await lines.next()).value ?? '';
};
const login = (await ask('Usuário: ')).trim();
const password = await ask('Senha (mínimo 8 caracteres): ');

if (!login || password.length < 8) {
  console.error('\nPreencha o usuário e uma senha com pelo menos 8 caracteres.');
  process.exit(1);
}
const db = openDb(process.env.DB_PATH ?? 'dados.sqlite');
db.setUser(login, password);
db.close();
console.log(`\nPronto. "${login}" já pode entrar no app.`);
process.exit(0);
