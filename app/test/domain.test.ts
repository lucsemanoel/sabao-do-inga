import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../src/lib/domain.ts';

const line = (over: Partial<d.Line> = {}): d.Line =>
  ({ id: 'l', productId: 'p-sabao', name: 'Sabão', detail: '', qty: 1, totalCents: 2500, ...over });
const card = (over: Partial<d.Card> = {}): d.Card =>
  ({ id: 'c', customerId: 'u', purchaseDate: '2026-12-18', dueDate: '2027-01-17', lines: [line()], payments: [], moves: [], ...over });
const customer = (over: Partial<d.Customer> = {}): d.Customer =>
  ({ id: 'u', cityId: 'x', name: 'Ana', street: 'Rua A', number: '1', phone: '', cpf: '', bolsaFinal: '', ...over });

test('datas passam de mês e de ano e mostram o ano', () => {
  assert.equal(d.addDays('2026-12-18', 30), '2027-01-17');
  assert.equal(d.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(d.daysBetween('2026-12-29', '2027-01-01'), 3);
  assert.equal(d.formatDate('2027-01-17'), '17/01/2027');
});

test('calendário começa no dia certo da semana', () => {
  const jan = d.monthGrid(2027, 0);
  assert.deepEqual(jan[0], [null, null, null, null, null, '2027-01-01', '2027-01-02']);
  assert.equal(jan.flat().filter(Boolean).length, 31);
});

test('dinheiro, CPF e telefone', () => {
  assert.equal(d.formatMoney(123456789), 'R$ 1.234.567,89');
  assert.equal(d.formatMoney(5), 'R$ 0,05');
  assert.equal(d.maskCpf('12345678901'), '123.456.789-01');
  assert.equal(d.maskCpf('1234'), '123.4');
  assert.equal(d.maskPhone('83999990000'), '(83) 99999-0000');
  assert.equal(d.maskPhone('8333330000'), '(83) 3333-0000');
  assert.equal(d.maskPhone('839'), '(83) 9');
});

test('dois sabões dão 50 reais e valor digitado à mão mantém a proporção', () => {
  assert.equal(d.withQty(line({ qty: 0, totalCents: 0 }), 2, 2500).totalCents, 5000);
  assert.equal(d.withQty(line({ qty: 2, totalCents: 4000 }), 3, 2500).totalCents, 6000);
});

test('pagamento em partes, sem passar do que falta', () => {
  let c = d.receive(card(), 1000, '2027-01-17', 'a');
  assert.equal(d.cardLeft(c), 1500);
  c = d.receive(c, 9999, '2027-01-17', 'b');
  assert.equal(d.cardPaid(c), 2500);
  assert.equal(d.isOpen(c), false);
  assert.equal(d.receive(c, 100, '2027-01-17', 'z'), c);
});

test('repassar guarda o histórico', () => {
  const c = d.postpone(card(), '2027-01-24', '2027-01-17');
  assert.equal(c.dueDate, '2027-01-24');
  assert.deepEqual(c.moves, [{ from: '2027-01-17', to: '2027-01-24', date: '2027-01-17' }]);
});

test('lembra o tipo que o cliente usa', () => {
  const cards = [
    card({ purchaseDate: '2026-10-01', lines: [line({ detail: 'Omo' })] }),
    card({ purchaseDate: '2026-12-01', lines: [line({ detail: 'Ariel' })] }),
    ...Array.from({ length: 5 }, () => card({ customerId: 'outro', lines: [line({ detail: 'Coco' })] })),
  ];
  assert.deepEqual(d.usualItems(cards.slice(0, 2)).map(d.lineLabel), ['Sabão Ariel']);
  assert.equal(d.detailSuggestions(cards, 'p-sabao', 'u').at(-1), 'Coco');
  assert.equal(d.detailSuggestions(cards, 'p-sabao')[0], 'Coco');
});

test('rota em ordem de rua e número; aviso soma o dia e conta os repassados', () => {
  const city = { id: 'x', name: 'Ingá' };
  const e = (id: string, number: string, over: Partial<d.Card> = {}) =>
    ({ card: card({ id, ...over }), customer: customer({ id, number }), city });
  const entries = [
    e('1', '100'),
    e('2', '20', { moves: [{ from: '2027-01-10', to: '2027-01-17', date: '2027-01-10' }] }),
    e('3', '3', { dueDate: '2026-12-01' }),
  ];
  assert.deepEqual(d.groupRoute(entries)[0]!.entries.map((x) => x.customer.number), ['3', '20', '100']);
  assert.deepEqual(d.buildReminders(entries, '2027-01-01', 60), [
    { date: '2027-01-17', title: 'Hoje tem 2 cobranças: R$ 50,00', body: 'Ingá. 1 cliente repassado para hoje.' },
  ]);
});

test('cartão pago não entra na lista de cobrança', () => {
  const paid = d.receive(card(), 2500, '2027-01-17', 'a');
  const list = d.openEntries([paid, card()], new Map([['u', customer()]]), new Map([['x', { id: 'x', name: 'Ingá' }]]));
  assert.equal(list.length, 1);
});
