import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../src/lib/domain.ts';
import { dropExamples, eraseDeleted, hasLeftovers } from '../src/lib/records.ts';
import { decodeBackup, encodeBackup, encodeVcf, isCopyFolder } from '../src/lib/backup-format.ts';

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
  assert.equal(d.formatMoney(125000), 'R$ 1.250');
  assert.deepEqual(['125', '50', '1.250', '24,75', '24,7', ''].map(d.parseMoney), [12500, 5000, 125000, 2400, 2400, 0]);
  assert.equal(d.maskCpf('12345678901'), '123.456.789-01');
  assert.equal(d.maskCpf('1234'), '123.4');
  assert.equal(d.maskPhone('83999990000'), '(83) 99999-0000');
  assert.equal(d.maskPhone('8333330000'), '(83) 3333-0000');
  assert.equal(d.maskPhone('839'), '(83) 9');
});

test('dois sabões dão 50 reais e valor digitado à mão mantém a proporção', () => {
  assert.equal(d.withQty(line({ qty: 0, totalCents: 0 }), 2, 2500).totalCents, 5000);
  assert.equal(d.withQty(line({ qty: 2, totalCents: 4000 }), 3, 2500).totalCents, 6000);
  // Três por 100 reais: dois ficam por 67, sem centavos.
  assert.equal(d.withQty(line({ qty: 3, totalCents: 10000 }), 2, 2500).totalCents, 6700);
  // Apagar a quantidade para escrever outra não perde o preço que o cartão já tinha.
  const cleared = d.withQty(line({ qty: 2, totalCents: 4000 }), 0, 2000);
  assert.equal(cleared.totalCents, 0);
  assert.equal(d.withQty(cleared, 3, 2000).totalCents, 6000);
});

test('vários tipos do mesmo produto: marca, divide a quantidade e desmarca', () => {
  const mark = (total: number, ...names: string[]) =>
    names.reduce<d.Share[]>((all, x) => d.togglePick(all, x, total), []).map((p) => `${p.qty} ${p.detail}`);
  assert.deepEqual(mark(3, 'MIX'), ['3 MIX']);
  assert.deepEqual(mark(3, 'MIX', 'CARIBE'), ['2 MIX', '1 CARIBE']);
  assert.deepEqual(mark(3, 'MIX', 'CARIBE', 'ARIEL'), ['1 MIX', '1 CARIBE', '1 ARIEL']);
  // Marcou mais tipos do que a quantidade: o cliente levou mais um.
  assert.deepEqual(mark(2, 'MIX', 'CARIBE', 'ARIEL'), ['1 MIX', '1 CARIBE', '1 ARIEL']);
  assert.deepEqual(mark(2, 'MIX', 'CARIBE', 'ARIEL', 'Mix'), ['1 CARIBE', '1 ARIEL']);
  assert.deepEqual(mark(2, 'MIX', 'CARIBE', 'CARIBE'), ['2 MIX']);
  const two = [{ detail: 'MIX', qty: 2 }, { detail: 'CARIBE', qty: 1 }];
  assert.deepEqual(d.sharePicks(two, 1, 2, 3).map((p) => p.qty), [1, 2]);
  assert.deepEqual(d.sharePicks(two, 0, 1, 3).map((p) => p.qty), [1, 2]);
  assert.deepEqual(d.sharePicks(two, 1, 5, 3).map((p) => p.qty), [1, 5]);
  assert.deepEqual(d.sharePicks([two[0]!], 0, 1, 2).map((p) => p.qty), [1]);
});

test('separar em tipos: uma linha para cada, sem mudar o valor, e o vendido mostra cada um', () => {
  let n = 0;
  const split = (lines: d.Line[], ...picks: [string, number][]) =>
    d.splitLines(lines, picks.map(([detail, qty]) => ({ detail, qty })), 2500, () => `n${++n}`);
  const show = (lines: d.Line[]) => lines.map((l) => [l.id, l.detail, l.qty, l.totalCents]);
  const three = split([line({ qty: 3, totalCents: 7500 })], ['MIX', 1], ['CARIBE', 1], ['ARIEL', 1]);
  assert.deepEqual(show(three), [['l', 'MIX', 1, 2500], ['n1', 'CARIBE', 1, 2500], ['n2', 'ARIEL', 1, 2500]]);
  // Três por R$ 100 continuam R$ 100.
  assert.equal(d.cardTotal({ lines: split([line({ qty: 3, totalCents: 10000 })], ['MIX', 1], ['CARIBE', 1], ['ARIEL', 1]) }), 10000);
  // Entrou mais um: cobra mais um e não mexe nos que já estavam.
  assert.deepEqual(show(split(three, ['MIX', 1], ['CARIBE', 1], ['ARIEL', 1], ['COCO', 1])).at(-1)!.slice(1), ['COCO', 1, 2500]);
  assert.deepEqual(show(split(three, ['MIX', 3])), [['l', 'MIX', 3, 7500]]);
  assert.deepEqual(show(split(three, ['MIX', 1], ['CARIBE', 1], ['ARIEL', 1], ['', 0])), show(three));
  // Quantidade ainda sem valor usa o preço da lista.
  assert.equal(split([line({ qty: 2, totalCents: 0 })], ['MIX', 1], ['COCO', 1])[0]!.totalCents, 2500);
  const products = d.SEED_PRODUCTS.map(d.upperName);
  assert.deepEqual(d.soldBetween([card({ cash: true, customerId: '', lines: three })], products, '2026-12-01', '2026-12-31').items, [
    { name: 'SABÃO', qty: 3, cents: 7500, details: [{ detail: 'ARIEL', qty: 1 }, { detail: 'CARIBE', qty: 1 }, { detail: 'MIX', qty: 1 }] },
  ]);
});

test('pagamento em partes, sem passar do que falta', () => {
  let c = d.receive(card(), 1000, '2027-01-17', 'a');
  assert.equal(d.cardLeft(c), 1500);
  c = d.receive(c, 9999, '2027-01-17', 'b');
  assert.equal(d.cardPaid(c), 2500);
  assert.equal(d.isOpen(c), false);
  assert.equal(d.receive(c, 100, '2027-01-17', 'z'), c);
});

test('corrigir um pagamento errado, sem passar do total, e apagar', () => {
  const c = card({ lines: [line({ totalCents: 5000 })], payments: [{ id: 'a', cents: 25, date: '2026-12-29' }, { id: 'b', cents: 1000, date: '2026-12-30' }] });
  const fixed = d.changePayment(c, 'a', 2500);
  assert.deepEqual(fixed.payments, [{ id: 'a', cents: 2500, date: '2026-12-29' }, c.payments[1]]);
  assert.equal(d.cardLeft(fixed), 1500);
  assert.equal(d.changePayment(c, 'a', 9999).payments[0]!.cents, 4000);
  assert.deepEqual(d.changePayment(c, 'a', 0).payments, [c.payments[1]]);
  // Marcado como pago por engano: volta a dever.
  const paid = d.receive(card(), 2500, '2026-12-29', 'x');
  assert.equal(d.isOpen(d.changePayment(paid, 'x', 1000)), true);
});

test('repassar guarda o histórico', () => {
  const c = d.postpone(card(), '2027-01-24', '2027-01-17');
  assert.equal(c.dueDate, '2027-01-24');
  assert.deepEqual(c.moves, [{ from: '2027-01-17', to: '2027-01-24', date: '2027-01-17' }]);
});

test('produto sempre em maiúsculo e preço achado pelo começo do nome', () => {
  const [l] = d.upperLines(card({ lines: [line({ name: 'Água sanitária', detail: 'flor de pera' })] })).lines;
  assert.equal(d.lineLabel(l!), 'ÁGUA SANITÁRIA FLOR DE PERA');
  assert.equal(d.productFor(d.SEED_PRODUCTS, 'sabao ariel')?.priceCents, 2500);
  assert.equal(d.productFor(d.SEED_PRODUCTS, 'PANO'), undefined);
  assert.equal(d.productFor(d.SEED_PRODUCTS, ''), undefined);
});

test('tipos para escolher: os deste cliente primeiro, sem repetir os iniciais', () => {
  const sabao = { id: 'p-sabao', name: 'SABÃO' };
  const cards = [
    card({ lines: [line({ detail: 'ARIEL' })] }),
    ...['a', 'b'].map((customerId) => card({ customerId, lines: [line({ detail: 'COCO' })] })),
  ];
  assert.deepEqual(d.detailOptions(cards, sabao, 'u'), ['ARIEL', 'COCO', 'MIX', 'CARIBE', 'SOFT', 'FLORAL']);
  assert.deepEqual(d.detailOptions([], sabao), ['MIX', 'CARIBE', 'SOFT', 'FLORAL', 'ARIEL', 'COCO']);
  assert.deepEqual(d.detailOptions([], { id: 'novo', name: 'LAVA LOUÇA' }), ['MAÇÃ', 'LIMÃO', 'NEUTRO', 'COCO']);
  assert.equal(d.detailOptions([card({ lines: [line({ productId: 'p-lava-louca', detail: 'MAÇA' })] })], { id: 'p-lava-louca', name: 'LAVA LOUÇA' }).length, 4);
  assert.deepEqual(d.detailOptions(cards, { id: 'p-rodo', name: 'RODO' }), []);
});

test('mudar um produto de lugar grava só as posições que mudaram', () => {
  const list = ['a', 'b', 'c', 'd'].map((id, order): d.Product => ({ id, name: id, priceCents: 100, order }));
  const moved = d.moveProduct(list, 3, 1);
  assert.deepEqual(moved.map((p) => [p.id, p.order]), [['d', 1], ['b', 2], ['c', 3]]);
  assert.deepEqual(d.moveProduct(list, 2, 2), []);
});

test('recebido separa por cidade, do pagamento mais novo para o mais antigo', () => {
  const pay = (id: string, date: string, cents: number) => ({ id, date, cents });
  const groups = d.receivedByCity(
    [card({ payments: [pay('a', '2026-12-05', 1000), pay('b', '2027-01-02', 500)] }), card({ payments: [pay('c', '2026-12-20', 700)] }),
      card({ customerId: 'w', payments: [pay('d', '2026-12-20', 300)] }), card({ customerId: 'sumiu', payments: [pay('z', '2026-12-20', 900)] })],
    new Map([['u', customer()], ['w', customer({ id: 'w', cityId: 'y' })]]),
    new Map([['x', { id: 'x', name: 'Ingá' }], ['y', { id: 'y', name: 'Alagoa Grande' }]]),
  );
  assert.deepEqual(
    groups.map((g) => [g.city.name, g.cents, g.payments.map((p) => p.id)]),
    [['Alagoa Grande', 300, ['d']], ['Ingá', 2200, ['b', 'c', 'a']]],
  );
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
    { date: '2027-01-17', title: 'Hoje tem 2 cobranças: R$ 50', body: '2 em Ingá. 1 cliente repassado para hoje.' },
  ]);
});

test('aviso do dia diz quantos cartões há em cada cidade', () => {
  const e = (id: string, name: string) => ({ card: card({ id }), customer: customer({ id }), city: { id: name, name } });
  const [r] = d.buildReminders([e('1', 'JUAREZ TÁVORA'), e('2', 'INGÁ'), e('3', 'JUAREZ TÁVORA')], '2027-01-01', 60);
  assert.deepEqual(r, { date: '2027-01-17', title: 'Hoje tem 3 cobranças: R$ 75', body: '1 em INGÁ, 2 em JUAREZ TÁVORA.' });
});

test('cartão pago não entra na lista de cobrança', () => {
  const paid = d.receive(card(), 2500, '2027-01-17', 'a');
  const list = d.openEntries([paid, card()], new Map([['u', customer()]]), new Map([['x', { id: 'x', name: 'Ingá' }]]));
  assert.equal(list.length, 1);
});

test('vendidos: soma por produto e tipo, só no período', () => {
  assert.deepEqual(d.periodRange('semana', '2026-12-29'), { from: '2026-12-27', to: '2027-01-02' });
  assert.deepEqual(d.periodRange('mes', '2027-02-10'), { from: '2027-02-01', to: '2027-02-28' });
  const products = d.SEED_PRODUCTS.map(d.upperName);
  const cards = [
    card({ lines: [line({ name: 'SABÃO', detail: 'MIX', qty: 2, totalCents: 5000 }), line({ productId: null, name: 'SABÃO ARIEL', qty: 3, totalCents: 7500 })] }),
    card({ purchaseDate: '2026-12-31', lines: [line({ detail: 'mix' }), line({ productId: 'p-rodo', name: 'RODO', qty: 8, totalCents: 1200 }), line({ productId: null, name: 'PANO', qty: 1, totalCents: 500 })] }),
    card({ purchaseDate: '2027-01-01', lines: [line({ qty: 9 })] }),
  ];
  const sold = d.soldBetween(cards, products, '2026-12-01', '2026-12-31');
  assert.equal(sold.cards, 2);
  assert.equal(sold.cents, 16700);
  assert.deepEqual(sold.items, [
    { name: 'SABÃO', qty: 6, cents: 15000, details: [{ detail: 'ARIEL', qty: 3 }, { detail: 'MIX', qty: 3 }] },
    { name: 'RODO', qty: 8, cents: 1200, details: [{ detail: '', qty: 8 }] },
    { name: 'PANO', qty: 1, cents: 500, details: [{ detail: '', qty: 1 }] },
  ]);
});

test('vendas abrem no mês dos cartões já escritos para a frente', () => {
  const on = (purchaseDate: string) => card({ purchaseDate });
  assert.equal(d.salesDay([], '2026-12-30'), '2026-12-30');
  assert.equal(d.salesDay([on('2026-12-29')], '2026-12-30'), '2026-12-30');
  assert.equal(d.salesDay([on('2026-12-29'), on('2027-01-01')], '2026-12-30'), '2027-01-01');
  // Ano digitado errado não leva a tela para longe.
  assert.equal(d.salesDay([on('2072-01-01')], '2026-12-30'), '2026-12-30');
});

test('pasta das cópias: reconhece a que já existe no celular', () => {
  const at = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments';
  assert.equal(isCopyFolder(`${at}/document/primary%3ADocuments%2FSab%C3%A3o%20do%20Ing%C3%A1/`), true);
  assert.equal(isCopyFolder('content://com.android.externalstorage.documents/tree/primary%3ASab%C3%A3o%20do%20Ing%C3%A1'), true);
  assert.equal(isCopyFolder(`${at}/`), false);
  assert.equal(isCopyFolder(`${at}/document/primary%3ADocuments%2FSab%C3%A3o%20do%20Ing%C3%A1%20antigo`), false);
});

test('resumo da cópia: conta o que existe e separa o à vista do fiado', () => {
  const rec = (kind: string, data: { id: string }, deleted = false) => ({ kind, data, deleted });
  assert.equal(
    d.describeRecords([
      rec('city', { id: 'x' }), rec('customer', customer()), rec('customer', { id: 'v' }, true), rec('card', card()),
      rec('card', card({ id: 'k', customerId: '', cash: true })), rec('product', { id: 'p' }),
    ]),
    '1 cidade, 1 cliente, 1 cartão, 1 venda à vista, R$ 25 a receber',
  );
  assert.equal(d.describeRecords([]), '0 cidades, 0 clientes, 0 cartões, R$ 0 a receber');
});

test('venda à vista não entra na cobrança', () => {
  const list = d.openEntries([card({ customerId: '', cash: true })], new Map([['u', customer()]]), new Map([['x', { id: 'x', name: 'Ingá' }]]));
  assert.equal(list.length, 0);
});

test('pagamento guarda a hora, e o tipo escrito uma vez volta como opção', () => {
  assert.equal(d.timeNow(new Date(2026, 11, 29, 7, 5)), '07:05');
  assert.equal(d.receive(card(), 1000, '2026-12-29', 'a', '17:20').payments[0]!.time, '17:20');
  assert.ok(d.detailOptions([card({ customerId: 'outro', lines: [line({ detail: 'LAVANDA' })] })], { id: 'p-sabao', name: 'SABÃO' }, 'u').includes('LAVANDA'));
});

test('essências mudadas em Produtos: apaga, corrige, acrescenta e tira a letra solta', () => {
  const sabao: d.Product = { id: 'p-sabao', name: 'SABÃO', priceCents: 2500, order: 0 };
  const old = card({ lines: [line({ detail: 'M' }), line({ id: 'l2', detail: 'ARIEL' })] });
  assert.ok(!d.detailOptions([old], sabao, 'u').includes('M'));
  assert.deepEqual(d.cleanDetails([' mix ', '', 'Maçã', 'MACA', 'MIX']), ['MIX', 'MAÇÃ']);
  // Apagou ARIEL da lista: não volta por causa do cartão antigo, nem quando ele é salvo de novo.
  const mine = { ...sabao, details: ['MIX', 'COCO'] };
  assert.deepEqual(d.detailOptions([old], mine, 'u'), ['MIX', 'COCO']);
  assert.deepEqual(d.learnDetails([mine], old.lines, old.lines), []);
  // Escreveu uma nova no cartão: entra na lista.
  assert.deepEqual(d.learnDetails([mine], [line({ detail: 'LAVANDA' })])[0]!.details, ['MIX', 'COCO', 'LAVANDA']);
  assert.deepEqual(d.learnDetails([sabao], [line({ detail: 'LAVANDA' })]), []);
  assert.deepEqual(d.detailOptions([old], { ...sabao, details: [] }, 'u'), []);
});

test('mensagem muda conforme o vencimento', () => {
  const m = (today: string) => d.chargeMessage(customer({ name: 'Ana Lima' }), 'Ingá', today, card());
  assert.match(m('2027-01-17'), /^Oi Ana,.*Hoje estou em Ingá para receber o valor de R\$ 25\. Passo aí na Rua A/);
  const shouted = d.upperCustomer(customer({ name: 'Érica Lima', street: 'Rua do Sol' }));
  assert.deepEqual([shouted.name, shouted.street], ['ÉRICA LIMA', 'RUA DO SOL']);
  assert.match(d.chargeMessage(shouted, 'SERRA RAJADA', '2027-01-17', card()), /^Oi Érica,.* em Serra Rajada .* na Rua do Sol,/);
  assert.match(m('2027-01-20'), /venceu em 17\/01\/2027/);
  assert.match(m('2027-01-10'), /vence em 17\/01\/2027/);
});

test('cópia em arquivo volta igual e arquivo estranho é recusado', () => {
  const rec = { kind: 'city' as const, id: 'x', data: { id: 'x', name: 'Ingá' }, updatedAt: 5, deleted: false };
  assert.deepEqual(decodeBackup(encodeBackup([{ ...rec, dirty: true }])), [rec]);
  for (const bad of ['', 'oi', '{}', '[]', 'null', '{"format":"sabao-do-inga","version":1,"records":[{"kind":"x"}]}'])
    assert.equal(decodeBackup(bad), null);
});

test('cópia em .vcf: contatos que a agenda abre, e tudo volta igual no app', () => {
  const rec = <K extends 'city' | 'customer' | 'card' | 'product'>(kind: K, data: { id: string }, deleted = false) =>
    ({ kind, id: data.id, data, updatedAt: 5, deleted, dirty: true });
  const records = [
    rec('city', { id: 'x', name: 'INGÁ' } as d.City), rec('customer', customer({ name: 'ZÉ; "BIU", 😊', phone: '(83) 99999-0000', cpf: '123.456.789-01' })),
    rec('customer', customer({ id: 'u2', name: 'ANA' })), rec('customer', { id: 'fora' }, true), rec('card', card()),
    rec('card', card({ id: 'k', customerId: '', cash: true })), rec('product', d.SEED_PRODUCTS[0]!),
  ];
  const text = encodeVcf(records);
  assert.deepEqual(decodeBackup(text), records.map(({ dirty: _, ...r }) => r));
  assert.deepEqual(decodeBackup(text.replace(/\r\n/g, '\n')), decodeBackup(text));
  assert.equal(text.match(/BEGIN:VCARD/g)!.length, 2);
  assert.ok(text.includes('FN:ZÉ\\; "BIU"\\, 😊\r\nTEL;TYPE=CELL:83999990000\r\nADR;TYPE=HOME:;;RUA A\\, 1;INGÁ;;;'.replace('RUA A', 'Rua A')));
  // O CPF não aparece como dado do contato.
  assert.ok(!text.includes('123.456.789-01'));
  assert.ok(text.split('\r\n').every((l) => l.length <= 75));
  assert.deepEqual(decodeBackup(encodeVcf([])), []);
  // Contatos comuns do celular ou arquivo cortado não são cópia do app.
  assert.equal(decodeBackup('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ana\r\nEND:VCARD\r\n'), null);
  assert.equal(decodeBackup(text.slice(0, 900)), null);
});

test('excluir apaga os dados e deixa só o id', () => {
  const rec = { id: 'u', data: customer({ cpf: '123.456.789-01' }), deleted: true };
  assert.equal(hasLeftovers(rec), true);
  assert.deepEqual(eraseDeleted(rec), { id: 'u', data: { id: 'u' }, deleted: true });
  assert.equal(hasLeftovers(eraseDeleted(rec)), false);
  const kept = { ...rec, deleted: false };
  assert.equal(eraseDeleted(kept), kept);
});

test('cartão novo fica em cima, mesmo com outro feito no mesmo dia', () => {
  const list = [card({ id: 'antigo', purchaseDate: '2026-10-01' }), card({ id: 'manha', createdAt: 1 }), card({ id: 'tarde', createdAt: 2 })];
  assert.deepEqual(list.sort(d.newestFirst).map((c) => c.id), ['tarde', 'manha', 'antigo']);
});

test('tira os clientes de exemplo e mantém o que foi cadastrado de verdade', () => {
  const rec = (kind: 'city' | 'customer' | 'card' | 'product', id: string, data: object = {}) =>
    ({ kind, id, data: { id, ...data }, updatedAt: 1, deleted: false, dirty: false });
  const left = dropExamples([
    rec('product', 'p-sabao'),
    rec('city', 'demo-c1'), rec('city', 'demo-c2'), rec('city', 'minha'),
    rec('customer', 'demo-u1', { cityId: 'demo-c1' }), rec('customer', 'ana', { cityId: 'demo-c2' }),
    rec('card', 'demo-k1', { customerId: 'demo-u1' }), rec('card', 'teste', { customerId: 'demo-u1' }), rec('card', 'da-ana', { customerId: 'ana' }),
  ]);
  assert.deepEqual(left.map((r) => r.id), ['p-sabao', 'demo-c2', 'minha', 'ana', 'da-ana']);
  assert.equal(left[1]!.dirty, true);
});

test('repasse mostra só quem foi repassado e ainda deve, por cidade e data de volta', () => {
  const entry = (id: string, city: string, over: Partial<d.Card>) =>
    ({ card: card({ id, ...over }), customer: customer({ id, name: id }), city: { id: city, name: city } });
  const moves = [{ from: '2026-12-20', to: '2027-01-05', date: '2026-12-20' }];
  const groups = d.groupMoved([
    entry('sem-repasse', 'Ingá', {}),
    entry('depois', 'Ingá', { moves, dueDate: '2027-01-09' }), entry('antes', 'Ingá', { moves, dueDate: '2027-01-05' }),
    entry('outra', 'Alagoa Grande', { moves, dueDate: '2027-01-20' }),
  ]);
  assert.deepEqual(groups.map((g) => [g.city.name, g.entries.map((e) => e.card.id)]), [['Alagoa Grande', ['outra']], ['Ingá', ['antes', 'depois']]]);
});
