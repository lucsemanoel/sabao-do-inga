import { addDays, SEED_PRODUCTS, type Card, type City, type Customer, type Line } from './domain';
import type { Kind, Rec } from './storage.types';

const CITIES = ['Alagoa Grande', 'Gurinhém', 'Ingá', 'Juarez Távora', 'Mulungu'];
const NAMES = [
  'Maria das Graças', 'Francisca Lima', 'Luzia Araújo', 'José Ferreira', 'Joana Batista', 'Raimunda Souza',
  'Geralda Matos', 'Antônia Silva', 'Severina Costa', 'Josefa Oliveira', 'Benedita Lopes', 'Aparecida Ramos',
  'Conceição Brito', 'Edna Cavalcanti', 'Rita Moura', 'Socorro Dias', 'Terezinha Alves', 'Marluce Pontes',
  'Ivonete Barros', 'Cícera Nunes',
];
const STREETS = ['Rua do Comércio', 'Rua Santo Antônio', 'Rua da Matriz'];
const DETAILS: Record<string, string[]> = {
  'p-sabao': ['Ariel', 'Omo', 'Coco'],
  'p-amaciante': ['azul', 'coco', 'flor de pera'],
};
/** Dias até o vencimento: uma pessoa atrasada, várias hoje e o resto espalhado. */
const DUE = [0, 0, 0, 0, 0, -6, 0, 1, 2, 2, 4, 5, 5, 7, 8, 9, 12, 15, 19, 26];

/** Dados inventados, só para conhecer o app. Nunca são enviados ao servidor. */
export function demoRecords(today: string): Rec[] {
  const rec = (kind: Kind, data: { id: string }): Rec =>
    ({ kind, id: data.id, data, updatedAt: 1, deleted: false, dirty: false });

  const cities: City[] = CITIES.map((name, i) => ({ id: `demo-c${i}`, name }));
  const cityOf = (i: number) => (DUE[i] === 0 ? (i < 4 ? 3 : 2) : i % CITIES.length);
  const customers: Customer[] = NAMES.map((name, i) => ({
    id: `demo-u${i}`, name, cityId: `demo-c${cityOf(i)}`,
    street: STREETS[i % 3]!, number: String(20 + ((i * 37) % 300)),
    phone: '', cpf: '', bolsaFinal: i % 2 ? String(i % 10) : '',
  }));

  const lines = (i: number): Line[] =>
    [0, 1 + (i % 4), 5 + (i % 6)].slice(0, 1 + (i % 3)).map((p, n) => {
      const product = SEED_PRODUCTS[p]!;
      const qty = 1 + ((i + n) % 3);
      const options = DETAILS[product.id];
      return {
        id: `l${n}`, productId: product.id, name: product.name, qty,
        detail: options ? options[i % options.length]! : '', totalCents: product.priceCents * qty,
      };
    });

  const cards: Card[] = NAMES.flatMap((_, i) => {
    const dueDate = addDays(today, DUE[i]!);
    const moved = i === 2 || i === 6;
    const current: Card = {
      id: `demo-k${i}`, customerId: `demo-u${i}`, lines: lines(i), dueDate,
      purchaseDate: addDays(dueDate, moved ? -37 : -30),
      payments: i === 3 ? [{ id: 'a', cents: 1500, date: addDays(today, -10) }] : [],
      moves: moved ? [{ from: addDays(dueDate, -7), to: dueDate, date: addDays(dueDate, -7) }] : [],
    };
    const oldLines = lines(i);
    const old: Card = {
      ...current, id: `demo-o${i}`, lines: oldLines, moves: [],
      purchaseDate: addDays(dueDate, -75), dueDate: addDays(dueDate, -45),
      payments: [{ id: 'a', cents: oldLines.reduce((s, l) => s + l.totalCents, 0), date: addDays(dueDate, -45) }],
    };
    return i % 2 ? [current, old] : [current];
  });

  return [
    ...cities.map((c) => rec('city', c)),
    ...customers.map((c) => rec('customer', c)),
    ...cards.map((c) => rec('card', c)),
  ];
}
