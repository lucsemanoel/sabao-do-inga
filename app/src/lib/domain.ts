// Regras do fiado. Este arquivo não importa nada para poder ser testado direto no Node.

export type City = { id: string; name: string };
export type Product = {
  id: string; name: string; priceCents: number; order: number;
  /** Tipos para escolher, depois que a lista foi mudada na aba Produtos. Sem isso, valem os iniciais e os já usados. */
  details?: string[];
};
export type Customer = {
  id: string;
  cityId: string;
  name: string;
  street: string;
  number: string;
  phone: string;
  cpf: string;
  /** Último número do cartão do Bolsa Família ('' quando não tem). */
  bolsaFinal: string;
};
export type Line = {
  id: string;
  productId: string | null;
  name: string;
  /** O tipo que o cliente usa: "Ariel", "coco", "flor de pera"... */
  detail: string;
  qty: number;
  totalCents: number;
};
export type Card = {
  id: string;
  customerId: string;
  purchaseDate: string;
  dueDate: string;
  lines: Line[];
  /** `time` é a hora em que foi recebido ('17:20'). Os mais antigos não têm. */
  payments: { id: string; cents: number; date: string; time?: string }[];
  /** Cada vez que o cliente pediu para voltar outro dia. */
  moves: { from: string; to: string; date: string }[];
  /** Hora em que o cartão foi feito. Os mais antigos não têm. */
  createdAt?: number;
  /** Venda à vista: já foi paga na hora e não tem cliente, então nunca entra no fiado. */
  cash?: boolean;
};

export const DEFAULT_TERM_DAYS = 30;

export const SEED_PRODUCTS: Product[] = (
  [
    ['sabao', 'Sabão', 2500],
    ['amaciante', 'Amaciante', 1500],
    ['lava-louca', 'Lava-louça', 800],
    ['desinfetante', 'Desinfetante', 1000],
    ['agua-sanitaria', 'Água sanitária', 800],
    ['polidor', 'Polidor de alumínio', 900],
    ['alvejante', 'Alvejante sem cloro', 1400],
    ['cheirinho', 'Cheirinho de casa', 1200],
    ['vassoura', 'Vassoura', 1300],
    ['pa', 'Pá', 900],
    ['rodo', 'Rodo', 1200],
  ] as const
).map(([id, name, priceCents], order) => ({ id: `p-${id}`, name, priceCents, order }));

// ---- Datas: sempre 'AAAA-MM-DD' no fuso do aparelho ----

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Meio-dia evita que horário de verão empurre a data para o dia vizinho. */
export const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12);
};
export const addDays = (iso: string, days: number) => {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
};
export const daysBetween = (from: string, to: string) =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
export const formatDate = (iso: string) => iso.split('-').reverse().join('/');

export const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const weekday = (iso: string) => WEEKDAYS[toDate(iso).getDay()]!;
export const timeNow = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const longDate = (iso: string) => {
  const d = toDate(iso);
  return `${weekday(iso)}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
};

/** Semanas do mês (domingo a sábado); null nos espaços vazios. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1, 12);
  const total = new Date(year, month + 1, 0, 12).getDate();
  const cells: (string | null)[] = Array(first.getDay()).fill(null);
  for (let d = 1; d <= total; d++) cells.push(toISO(new Date(year, month, d, 12)));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

// ---- Texto e números ----

export const digits = (text: string) => text.replace(/\D/g, '');
/** Valor sem centavos: 12500 vira "125". Só os valores antigos que têm centavos mostram a vírgula. */
export const moneyText = (cents: number) => {
  const abs = Math.abs(Math.round(cents));
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return abs % 100 ? `${reais},${pad(abs % 100)}` : reais;
};
export const formatMoney = (cents: number) => `${cents < 0 ? '-' : ''}R$ ${moneyText(cents)}`;
/** O que foi digitado são reais: "125" vale R$ 125. O que vier depois da vírgula não conta. */
export const parseMoney = (text: string) => Number(digits(text.split(',')[0]!).slice(0, 6)) * 100;
export const maskCpf = (text: string) => {
  const d = digits(text).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
};
export const maskPhone = (text: string) => {
  const d = digits(text).slice(0, 11);
  if (d.length <= 2) return d;
  const cut = d.length > 10 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? `-${d.slice(cut)}` : ''}`;
};
export const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR');
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const lineLabel = (l: Pick<Line, 'name' | 'detail'>) => [l.name, l.detail].filter(Boolean).join(' ');

// ---- Cartão ----

/** Nomes de produto, cidade e cliente aparecem sempre em letra maiúscula, mesmo nos cartões antigos. */
export const upperName = <P extends { name: string }>(p: P): P => ({ ...p, name: p.name.toUpperCase() });
export const upperCustomer = (c: Customer): Customer => ({ ...upperName(c), street: c.street.toUpperCase() });
/** Nas mensagens, tudo em maiúsculo parece grito: "RUA DO SOL" vira "Rua do Sol". */
const gentle = (text: string) =>
  text.toLowerCase().split(' ').map((w) => (/^(d[aeo]s?|e)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
export const upperLines = (c: Card): Card => ({
  ...c, lines: c.lines.map((l) => ({ ...upperName(l), detail: l.detail.toUpperCase() })),
});

/** O cartão mais novo fica sempre em cima. */
export const newestFirst = (a: Card, b: Card) =>
  b.purchaseDate.localeCompare(a.purchaseDate) || (b.createdAt ?? 0) - (a.createdAt ?? 0);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const cardTotal = (c: Pick<Card, 'lines'>) => sum(c.lines.map((l) => l.totalCents));
export const cardPaid = (c: Pick<Card, 'payments'>) => sum(c.payments.map((p) => p.cents));
export const cardLeft = (c: Card) => Math.max(0, cardTotal(c) - cardPaid(c));
export const isOpen = (c: Card) => cardLeft(c) > 0;

/** Mudou a quantidade: mantém o preço por unidade, mesmo que o valor tenha sido digitado à mão. Não sobra centavo. */
export function withQty(line: Line, qty: number, priceCents: number): Line {
  const unit = line.qty > 0 && line.totalCents > 0 ? line.totalCents / line.qty : priceCents;
  return { ...line, qty, totalCents: Math.round((unit * qty) / 100) * 100 };
}

/** Quantos de cada tipo, na hora de escolher: 1 MIX, 1 CARIBE, 1 ARIEL. */
export type Share = { detail: string; qty: number };
const picked = (picks: Share[]) => sum(picks.map((p) => p.qty));

/** Muda a quantidade de um tipo e acerta os outros, para a soma continuar a do cartão. Nenhum outro fica sem nada: se precisar, a soma aumenta. */
export function sharePicks(picks: Share[], index: number, qty: number, total: number): Share[] {
  const next = picks.map((p, i) => (i === index ? { ...p, qty } : { ...p }));
  const biggest = () => next.filter((_, i) => i !== index).sort((a, b) => b.qty - a.qty)[0];
  const missing = total - picked(next);
  if (missing > 0 && biggest()) biggest()!.qty += missing;
  for (let extra = -missing; extra > 0 && (biggest()?.qty ?? 0) > 1; extra--) biggest()!.qty--;
  return next;
}

/** Marca ou desmarca um tipo. O primeiro leva a quantidade toda; cada um que entra depois tira uma do que tem mais. */
export function togglePick(picks: Share[], detail: string, total: number): Share[] {
  const at = picks.findIndex((p) => normalize(p.detail) === normalize(detail));
  if (at >= 0) return sharePicks(picks, at, 0, total).filter((_, i) => i !== at);
  return sharePicks([...picks, { detail, qty: 0 }], picks.length, Math.max(1, total - picked(picks)), total);
}

/** Separa um produto do cartão em uma linha para cada tipo, sem mudar o valor quando a quantidade é a mesma. */
export function splitLines(lines: Line[], picks: Share[], priceCents: number, newId: () => string): Line[] {
  const written = lines.filter((l) => l.qty);
  const same = (p: Share) => written.filter((l) => normalize(l.detail) === normalize(p.detail));
  const isKept = (p: Share) => sum(same(p).map((l) => l.qty)) === p.qty;
  const wanted = picks.filter((p) => p.qty > 0);
  const kept = wanted.filter(isKept).flatMap(same);
  const old = written.filter((l) => !kept.includes(l));
  const fresh = wanted.filter((p) => !isKept(p));

  const from = old.length ? old : written;
  const oldQty = sum(from.map((l) => l.qty));
  const oldCents = sum(from.map((l) => l.totalCents));
  const qty = picked(fresh);
  const total = old.length && oldCents && qty === oldQty ? oldCents : Math.round(((oldCents / oldQty || priceCents) * qty) / 100) * 100;
  // O que sobra da divisão fica no último: três por R$ 100 não viram R$ 99.
  let doneQty = 0;
  let doneCents = 0;
  const free = old.filter((l) => !fresh.some((p) => same(p)[0] === l));
  const made = fresh.map((p): Line => {
    doneQty += p.qty;
    const until = doneQty === qty ? total : Math.round((total * doneQty) / qty / 100) * 100;
    const totalCents = until - doneCents;
    doneCents = until;
    const base = same(p)[0] ?? free.shift() ?? { ...lines[0]!, id: newId() };
    return { ...base, detail: p.detail, qty: p.qty, totalCents };
  });
  return wanted.flatMap((p) => (isKept(p) ? same(p) : [made[fresh.indexOf(p)]!]));
}

export function receive(card: Card, cents: number, date: string, paymentId: string, time?: string): Card {
  const amount = Math.min(cents, cardLeft(card));
  if (amount <= 0) return card;
  return { ...card, payments: [...card.payments, { id: paymentId, cents: amount, date, ...(time && { time }) }] };
}

/** Corrige o valor de um pagamento, sem passar do total do cartão. Com zero, o pagamento sai. */
export function changePayment(card: Card, paymentId: string, cents: number): Card {
  const others = card.payments.filter((p) => p.id !== paymentId);
  const amount = Math.min(cents, cardTotal(card) - cardPaid({ payments: others }));
  if (amount <= 0) return { ...card, payments: others };
  return { ...card, payments: card.payments.map((p) => (p.id === paymentId ? { ...p, cents: amount } : p)) };
}

export function postpone(card: Card, to: string, date: string): Card {
  if (to === card.dueDate) return card;
  return { ...card, dueDate: to, moves: [...card.moves, { from: card.dueDate, to, date }] };
}

/** Tipos que já aparecem para escolher, antes mesmo da primeira venda. */
const FIRST_DETAILS: Record<string, string[]> = {
  sabao: ['MIX', 'CARIBE', 'SOFT', 'FLORAL', 'ARIEL', 'COCO'],
  amaciante: ['DOWNY', 'FLOR DE YPÊ', 'COCO'],
  'lava-louca': ['MAÇÃ', 'LIMÃO', 'NEUTRO', 'COCO'],
  desinfetante: ['MARINHO', 'PALMOLIVE', 'LAVANDA'],
};
/** Acha pelo produto inicial ou pelo nome, para valer também se ele foi cadastrado de novo. */
const firstDetails = (product: Pick<Product, 'id' | 'name'>) =>
  FIRST_DETAILS[product.id.replace(/^p-/, '')] ?? FIRST_DETAILS[normalize(product.name).replace(/\s+/g, '-')] ?? [];

type WithDetails = Pick<Product, 'id' | 'name' | 'details'>;

/** Tipos para escolher: primeiro os deste cliente, depois os mais vendidos e os iniciais. */
export function detailOptions(cards: Card[], product: WithDetails, customerId?: string): string[] {
  const seen = new Map((product.details ?? firstDetails(product)).map((text) => [normalize(text), { text, score: 0 }]));
  for (const card of cards)
    for (const line of card.lines) {
      if (line.productId !== product.id || !line.detail) continue;
      const key = normalize(line.detail);
      // Fora da lista: o que foi apagado em Produtos e as letras soltas, como o "M" dos cartões antigos.
      if (!seen.has(key) && (product.details || key.length < 2)) continue;
      const item = seen.get(key) ?? { text: line.detail, score: 0 };
      item.score += card.customerId === customerId ? 1000 : 1;
      seen.set(key, item);
    }
  return [...seen.values()].sort((a, b) => b.score - a.score).map((i) => i.text);
}

/** Lista de tipos pronta para guardar: em maiúsculo, sem vazios e sem repetidos. */
export const cleanDetails = (list: string[]) =>
  list.map((x) => x.trim().toUpperCase()).filter((x, i, all) => x && all.findIndex((y) => normalize(y) === normalize(x)) === i);

/** Um tipo novo escrito no cartão entra na lista do produto. Só os que mudaram: salvar um cartão antigo não traz de volta o que foi apagado. */
export function learnDetails(products: Product[], lines: Line[], before: Line[] = []): Product[] {
  return products.flatMap((p) => {
    if (!p.details) return [];
    const known = new Set(p.details.map(normalize));
    const fresh = lines
      .filter((l) => l.productId === p.id && normalize(l.detail).length > 1 && !known.has(normalize(l.detail)))
      .filter((l) => normalize(before.find((b) => b.id === l.id)?.detail ?? '') !== normalize(l.detail))
      .map((l) => l.detail);
    return fresh.length ? [{ ...p, details: cleanDetails([...p.details, ...fresh]) }] : [];
  });
}

/** Muda um produto de lugar. Devolve só os que ficaram com outra posição, para gravar. */
export function moveProduct(products: Product[], from: number, to: number): Product[] {
  const list = [...products];
  list.splice(to, 0, ...list.splice(from, 1));
  return list.map((p, order) => ({ ...p, order })).filter((p) => products.find((x) => x.id === p.id)!.order !== p.order);
}

/** O produto da lista que começa o texto: "Sabão Ariel" usa o preço do Sabão. */
export function productFor(products: Product[], text: string): Product | undefined {
  const name = `${normalize(text)} `;
  return products
    .filter((p) => name.startsWith(`${normalize(p.name)} `))
    .sort((a, b) => b.name.length - a.name.length)[0];
}

// ---- Rota do dia e avisos ----

export type DueEntry = { card: Card; customer: Customer; city: City };

export function openEntries(cards: Card[], customers: Map<string, Customer>, cities: Map<string, City>): DueEntry[] {
  const out: DueEntry[] = [];
  for (const card of cards) {
    if (!isOpen(card)) continue;
    const customer = customers.get(card.customerId);
    const city = customer && cities.get(customer.cityId);
    if (customer && city) out.push({ card, customer, city });
  }
  return out;
}

export type Received = { id: string; date: string; time?: string; cents: number; customer: Customer; city: City };

export type CityReceived = { city: City; cents: number; payments: Received[] };

/** Todos os pagamentos, separados por cidade; em cada uma, do mais novo para o mais antigo. */
export function receivedByCity(cards: Card[], customers: Map<string, Customer>, cities: Map<string, City>): CityReceived[] {
  const groups = new Map<string, CityReceived>();
  for (const card of cards) {
    const customer = customers.get(card.customerId);
    const city = customer && cities.get(customer.cityId);
    if (!customer || !city) continue;
    for (const p of card.payments) {
      const g = groups.get(city.id) ?? { city, cents: 0, payments: [] };
      g.payments.push({ ...p, customer, city });
      g.cents += p.cents;
      groups.set(city.id, g);
    }
  }
  for (const g of groups.values()) g.payments.sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '') || byName(a.customer, b.customer));
  return [...groups.values()].sort((a, b) => byName(a.city, b.city));
}

export type CityRoute = { city: City; entries: DueEntry[]; cents: number };

/** Agrupa por cidade e ordena por rua e número, que é a ordem de passar nas casas. */
export function groupRoute(entries: DueEntry[]): CityRoute[] {
  const groups = new Map<string, CityRoute>();
  for (const e of entries) {
    const g = groups.get(e.city.id) ?? { city: e.city, entries: [], cents: 0 };
    g.entries.push(e);
    g.cents += cardLeft(e.card);
    groups.set(e.city.id, g);
  }
  for (const g of groups.values())
    g.entries.sort(
      (a, b) =>
        a.customer.street.localeCompare(b.customer.street, 'pt-BR') ||
        (parseInt(a.customer.number) || 0) - (parseInt(b.customer.number) || 0) ||
        byName(a.customer, b.customer),
    );
  return [...groups.values()].sort((a, b) => byName(a.city, b.city));
}

/** Quem foi repassado e ainda deve: cidades de A a Z e, em cada uma, quem volta primeiro em cima. */
export function groupMoved(entries: DueEntry[]): CityRoute[] {
  const groups = groupRoute(entries.filter((e) => e.card.moves.length)).sort((a, b) => byName(a.city, b.city));
  for (const g of groups) g.entries.sort((a, b) => a.card.dueDate.localeCompare(b.card.dueDate) || byName(a.customer, b.customer));
  return groups;
}

// ---- O que foi vendido ----

export type Period = 'dia' | 'semana' | 'mes';
/** Primeiro e último dia do período em que a data cai. A semana vai de domingo a sábado. */
export function periodRange(period: Period, iso: string): { from: string; to: string } {
  const d = toDate(iso);
  if (period === 'dia') return { from: iso, to: iso };
  if (period === 'semana') return { from: addDays(iso, -d.getDay()), to: addDays(iso, 6 - d.getDay()) };
  return { from: toISO(new Date(d.getFullYear(), d.getMonth(), 1, 12)), to: toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) };
}

/** Dia em que a tela de vendas abre. Quem já escreve os cartões do mês que vem vê esse mês, e não o de hoje. */
export function salesDay(sales: Card[], today: string): string {
  // Uma data muito à frente deve ser erro de digitação: não muda onde a tela abre.
  const limit = addDays(today, 31);
  return sales.reduce((day, c) => (c.purchaseDate > day && c.purchaseDate <= limit ? c.purchaseDate : day), today);
}

export type Sold = { name: string; qty: number; cents: number; details: { detail: string; qty: number }[] };

/** Quanto saiu de cada produto e de cada tipo, pela data da compra. Os produtos ficam na sequência do cartão. */
export function soldBetween(cards: Card[], products: Product[], from: string, to: string) {
  const inside = cards.filter((c) => c.purchaseDate >= from && c.purchaseDate <= to);
  const sold = new Map<string, Sold>();
  for (const line of inside.flatMap((c) => c.lines)) {
    // "SABÃO ARIEL" escrito na última linha do cartão conta como SABÃO, tipo ARIEL.
    const product = line.productId ? products.find((p) => p.id === line.productId) : productFor(products, line.name);
    const name = product?.name ?? line.name.trim();
    const written = !line.productId && product ? line.name.trim().split(/\s+/).slice(product.name.trim().split(/\s+/).length).join(' ') : '';
    const detail = [written, line.detail.trim()].filter(Boolean).join(' ');
    const item = sold.get(normalize(name)) ?? { name, qty: 0, cents: 0, details: [] };
    item.qty += line.qty;
    item.cents += line.totalCents;
    const same = item.details.find((x) => normalize(x.detail) === normalize(detail));
    if (same) same.qty += line.qty;
    else item.details.push({ detail, qty: line.qty });
    sold.set(normalize(name), item);
  }
  // O que não está na lista de produtos fica no fim.
  const place = (i: Sold) => (products.findIndex((p) => p.name === i.name) + 1) || products.length + 1;
  const items = [...sold.values()].sort((a, b) => place(a) - place(b) || byName(a, b));
  for (const i of items) i.details.sort((a, b) => b.qty - a.qty || a.detail.localeCompare(b.detail, 'pt-BR'));
  return { cards: inside.length, cents: sum(items.map((i) => i.cents)), items };
}

/** O que existe em uma cópia ou no app, para comparar os dois sem precisar apagar nada. */
export function describeRecords(records: { kind: string; data: unknown; deleted: boolean }[]): string {
  const of = <R>(kind: string) => records.filter((r) => r.kind === kind && !r.deleted).map((r) => r.data as R);
  const customers = of<Customer>('customer');
  const ids = new Set(customers.map((c) => c.id));
  const all = of<Card>('card');
  const cards = all.filter((c) => !c.cash && ids.has(c.customerId));
  const cash = all.filter((c) => c.cash).length;
  return [
    plural(of('city').length, 'cidade', 'cidades'), plural(customers.length, 'cliente', 'clientes'), plural(cards.length, 'cartão', 'cartões'),
    ...(cash ? [plural(cash, 'venda à vista', 'vendas à vista')] : []), `${formatMoney(sum(cards.map(cardLeft)))} a receber`,
  ].join(', ');
}

/** Texto pronto do WhatsApp; o Henrique pode mudar antes de enviar. */
export function chargeMessage(customer: Customer, city: string, today: string, card?: Card): string {
  const hello = `Oi ${gentle(customer.name.split(' ')[0]!)}, aqui é o Henrique do Sabão do Ingá 😊`;
  if (!card) return `${hello} Tudo bem? Está precisando de algum produto de limpeza?`;
  const value = formatMoney(cardLeft(card));
  if (card.dueDate === today)
    return `${hello} Hoje estou em ${gentle(city)} para receber o valor de ${value}. Passo aí${customer.street ? ` na ${gentle(customer.street)}` : ''}, tudo bem?`;
  if (card.dueDate < today)
    return `${hello} O seu cartão de ${value} venceu em ${formatDate(card.dueDate)}. Qual o melhor dia para eu passar aí?`;
  return `${hello} Passando para lembrar do seu cartão de ${value}, que vence em ${formatDate(card.dueDate)}.`;
}

export type Reminder = { date: string; title: string; body: string };

/** Um aviso por dia que tem cobrança, a partir de `from`. */
export function buildReminders(entries: DueEntry[], from: string, max: number): Reminder[] {
  const days = new Map<string, DueEntry[]>();
  for (const e of entries) {
    if (e.card.dueDate < from) continue;
    days.set(e.card.dueDate, [...(days.get(e.card.dueDate) ?? []), e]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, max)
    .map(([date, list]) => {
      const moved = list.filter((e) => e.card.moves.at(-1)?.to === date).length;
      const cities = groupRoute(list).map((g) => `${g.entries.length} em ${g.city.name}`).join(', ');
      const total = formatMoney(sum(list.map((e) => cardLeft(e.card))));
      return {
        date,
        title: `Hoje tem ${plural(list.length, 'cobrança', 'cobranças')}: ${total}`,
        body: `${cities}.${moved ? ` ${plural(moved, 'cliente repassado', 'clientes repassados')} para hoje.` : ''}`,
      };
    });
}
