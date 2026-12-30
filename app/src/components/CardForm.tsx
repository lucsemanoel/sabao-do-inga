import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { call, openMap, writeMessage } from '../lib/contact';
import {
  addDays, cardLeft, cardPaid, cardTotal, DEFAULT_TERM_DAYS, detailOptions, digits, formatDate, formatMoney, isOpen, learnDetails, maskCpf,
  maskPhone, normalize, plural, productFor, sharePicks, splitLines, togglePick, upperLines, withQty,
  type Card, type Customer, type Line, type Share, type Product,
} from '../lib/domain';
import { getData, newId, useData, useToday, write, type Write } from '../lib/store';
import { color, font, MAX_WIDTH } from '../lib/theme';
import { askConfirm, buzz, openPayment, openPostpone, openReceive, showToast } from '../lib/ui-store';
import { DateField } from './Calendar';
import { Logo } from './Logo';
import { Body, Btn, Chip, Field, goBack, Header, IconBtn, matches, MoneyField, s, Sheet, T, Tap } from './ui';

/** Escolhe o tipo com um toque ou escreve outro. */
function DetailPicker({ value, options, onDone }: { value: string; options: string[]; onDone: (detail: string) => void }) {
  const [text, setText] = useState(value);
  const done = () => onDone(text.trim().toUpperCase());
  // Ao escrever, ficam só as opções que combinam.
  const shown = text === value ? options : options.filter((x) => matches(x, text));
  return (
    <>
      {!!shown.length && (
        <View style={s.wrap}>
          {shown.map((x) => <Chip key={x} title={x} selected={x === value} onPress={() => onDone(x)} />)}
        </View>
      )}
      <Field
        label="Ou escreva outro" upper autoFocus={!options.length} value={text}
        onChangeText={setText} returnKeyType="done" onSubmitEditing={done}
      />
      <Btn title="Pronto" onPress={done} />
    </>
  );
}

/** Com dois ou mais, dá para marcar vários tipos e dizer quantos de cada. */
function DetailsPicker({ lines, options, onDone }: { lines: Line[]; options: string[]; onDone: (picks: Share[]) => void }) {
  const total = lines.reduce((n, l) => n + l.qty, 0);
  const [picks, setPicks] = useState(() =>
    lines.filter((l) => l.qty && l.detail).reduce<Share[]>((all, { detail, qty }) => {
      const same = all.find((p) => normalize(p.detail) === normalize(detail));
      return same ? all.map((p) => (p === same ? { ...p, qty: p.qty + qty } : p)) : [...all, { detail, qty }];
    }, []),
  );
  const [text, setText] = useState('');
  const isOn = (detail: string) => picks.some((p) => normalize(p.detail) === normalize(detail));
  const written = text.trim().toUpperCase();
  const withText = written && !isOn(written) ? togglePick(picks, written, total) : picks;
  const all = [...options, ...picks.map((p) => p.detail).filter((x) => !options.some((o) => normalize(o) === normalize(x)))];
  const shown = all.filter((x) => matches(x, text));
  const missing = total - picks.reduce((n, p) => n + p.qty, 0);
  return (
    <>
      <T c={color.muted}>Pode marcar mais de um.</T>
      {!!shown.length && (
        <View style={s.wrap}>
          {shown.map((x) => (
            <Chip key={x} title={x} selected={isOn(x)} onPress={() => { setPicks(togglePick(picks, x, total)); setText(''); }} />
          ))}
        </View>
      )}
      {picks.map((p, i) => (
        <View key={p.detail} style={s.row}>
          <Field
            label={`Quantidade de ${p.detail}`} hideLabel value={p.qty ? String(p.qty) : ''} keyboardType="number-pad" inputMode="numeric"
            selectTextOnFocus inputStyle={v.qty}
            onChangeText={(value) => setPicks(sharePicks(picks, i, Number(digits(value).slice(0, 3)), total))}
          />
          <T v="strong" style={{ flex: 1 }}>{p.detail}</T>
        </View>
      ))}
      {picks.length > 0 && missing > 0 && <T v="strong" c={color.orange}>{`Falta escolher ${missing}`}</T>}
      <Field
        label="Ou escreva outro" upper autoFocus={!options.length && !picks.length} value={text} onChangeText={setText}
        returnKeyType="done" submitBehavior="submit" onSubmitEditing={() => { setPicks(withText); setText(''); }}
      />
      <Btn title="Pronto" onPress={() => onDone(withText)} />
    </>
  );
}

/** Largura aproximada do texto em maiúsculas com letra de tamanho 1: o I é estreito; M, W, O e Q são largos. */
const wide = (text: string) => [...text].reduce((n, c) => n + (/[IÍ1 -]/.test(c) ? 0.32 : /[MW]/.test(c) ? 0.9 : /[OÓÔÕQGN]/.test(c) ? 0.76 : 0.65), 0);
const size = (fontSize: number) => ({ fontSize, lineHeight: Math.round(fontSize * 1.3) });
const longest = (text: string, size: (word: string) => number) => Math.max(...text.split(/[\s-]+/).map(size));

/** Letras do nome e do tipo para os dois caberem lado a lado, sem partir palavra. `scale` é a letra maior escolhida no celular. */
function sideBySide(name: string, detail: string, room: number, scale: number) {
  const words = longest(name, (w) => w.length);
  const nameSize = (words <= 6 ? 16 : words <= 9 ? 14 : 12.5) * scale;
  // Primeiro tenta deixar os dois em uma linha só, diminuindo um pouco as letras: "AMACIANTE FLOR DE YPÊ".
  for (const n of [nameSize, 14, 12.5]) {
    const one = Math.min(15 * scale, (room - wide(name) * n - 5 - 13 - 4) / wide(detail));
    if (n <= nameSize && one >= 10.5) return { nameMax: room, name: size(n), detail: size(one) };
  }
  const nameMax = room * (/[\s-]/.test(name) ? 0.54 : 0.62);
  // 5 é o espaço entre os dois; 13 são as bordas e folgas do quadradinho.
  const left = room - Math.min(nameMax, wide(name) * nameSize) - 5 - 13;
  const detailSize = Math.max(10, Math.min(15 * scale, left / longest(detail, wide)));
  return { nameMax, name: size(nameSize), detail: size(detailSize) };
}

/** Uma linha do cartão: escreve a quantidade no quadradinho e o valor aparece sozinho. */
function LineRow({ line, price, options = [], group = [line], onChange, onSplit }: {
  line: Line; price: number; options?: string[]; onChange: (line: Line) => void;
  /** As linhas do mesmo produto no cartão, uma para cada tipo. */
  group?: Line[]; onSplit: (before: Line[], after: Line[]) => void;
}) {
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  // Guarda o preço de cada um, para não se perder enquanto a quantidade é apagada e escrita de novo.
  const [unit, setUnit] = useState(line.qty ? line.totalCents / line.qty : 0);
  const [choosing, setChoosing] = useState(false);
  const each = unit || price;
  const count = group.reduce((n, l) => n + l.qty, 0);
  const name = line.name || 'outro produto';
  const { width, fontScale } = useWindowDimensions();
  // 192 é o que a quantidade, o valor e as margens ocupam na linha.
  const beside = line.qty && line.detail ? sideBySide(line.name, line.detail, Math.min(width, MAX_WIDTH) - 192, Math.min(fontScale, 1.1)) : null;
  return (
    <View style={v.line}>
      <Field
        ref={box} label={`Quantidade de ${name}`} hideLabel value={line.qty ? String(line.qty) : ''}
        keyboardType="number-pad" inputMode="numeric" selectTextOnFocus inputStyle={v.qty}
        onChangeText={(text) => onChange(withQty(line, Number(digits(text).slice(0, 3)), each))}
      />
      {line.productId ? (
        <View style={v.product}>
          <Pressable
            onPress={() => (line.qty ? setChoosing(true) : box.current?.focus())}
            accessibilityRole="button" accessibilityLabel={line.qty ? `Escolher o tipo de ${name}` : name}
            style={[v.name, beside && { maxWidth: beside.nameMax }]}
          >
            <T maxFontSizeMultiplier={1.1} allowFontScaling={!beside} style={[{ flexShrink: 1 }, beside?.name]}>{line.name}</T>
            {!!line.qty && !line.detail && <View style={v.square}><Ionicons name="pencil" size={15} color={color.blue} /></View>}
          </Pressable>
          {beside && (
            <Tap onPress={() => setChoosing(true)} label={`Trocar o tipo de ${name}`} style={v.detail}>
              <T v="strong" allowFontScaling={false} style={beside.detail}>{line.detail}</T>
            </Tap>
          )}
          <Sheet open={choosing} onClose={() => setChoosing(false)} title={`Qual ${line.name}?`}>
            {count > 1 ? (
              <DetailsPicker
                lines={group} options={options}
                onDone={(picks) => {
                  const missing = count - picks.reduce((n, p) => n + p.qty, 0);
                  onSplit(group, splitLines(group, [...picks, { detail: '', qty: Math.max(0, missing) }], price, newId));
                  setChoosing(false);
                }}
              />
            ) : (
              <DetailPicker
                value={line.detail} options={options}
                onDone={(detail) => { onChange({ ...line, detail }); setChoosing(false); }}
              />
            )}
          </Sheet>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <Field
            label="Nome do produto" hideLabel grow upper placeholder="Outro produto" value={line.name}
            inputStyle={{ paddingHorizontal: 8 }}
            onChangeText={(text) => onChange({ ...line, name: text })}
            // Escreveu a quantidade antes do nome: o preço entra quando o nome fica pronto.
            onBlur={() => { if (line.qty && !line.totalCents && each) onChange(withQty(line, line.qty, each)); }}
          />
        </View>
      )}
      <View style={{ width: 72 }}>
        <MoneyField
          label={`Valor de ${name}`} hideLabel placeholder="" cents={line.totalCents} inputStyle={{ paddingHorizontal: 5 }}
          onChange={(totalCents) => {
            const qty = line.qty || (totalCents ? 1 : 0);
            if (totalCents) setUnit(totalCents / qty);
            onChange({ ...line, qty, totalCents });
          }}
        />
      </View>
    </View>
  );
}

const blankLine = (product: Product | null): Line => ({
  id: newId(), productId: product?.id ?? null, name: product?.name ?? '', detail: '', qty: 0, totalCents: 0,
});

function ProductItem({ product, lines, options, onChange, onSplit }: {
  product: Product; lines: Line[]; options: string[]; onChange: (line: Line) => void; onSplit: (before: Line[], after: Line[]) => void;
}) {
  // A linha vazia já nasce com id: ao digitar, ela entra no cartão sem fechar o teclado.
  const [blank] = useState(() => blankLine(product));
  return (lines.length ? lines : [blank]).map((line) => (
    <LineRow key={line.id} line={line} price={product.priceCents} options={options} group={lines.length ? lines : [blank]} onChange={onChange} onSplit={onSplit} />
  ));
}

function CustomerFields({ value, onChange }: { value: Customer; onChange: (patch: Partial<Customer>) => void }) {
  return (
    <>
      <Field inline grow label="Cliente" upper value={value.name} onChangeText={(name) => onChange({ name })} />
      <Field inline grow label="Rua" upper value={value.street} onChangeText={(street) => onChange({ street })} />
      <Field inline label="Número" value={value.number} keyboardType="number-pad" onChangeText={(number) => onChange({ number })} />
      <Field
        inline label="Tel" value={value.phone} keyboardType="number-pad" inputMode="numeric"
        onChangeText={(phone) => onChange({ phone: maskPhone(phone) })}
      />
      <Field
        inline label="CPF" value={value.cpf} keyboardType="number-pad" inputMode="numeric"
        onChangeText={(cpf) => onChange({ cpf: maskCpf(cpf) })}
      />
      <Field
        inline label="Cartão do Bolsa Família final" value={value.bolsaFinal} keyboardType="number-pad" inputMode="numeric"
        selectTextOnFocus onChangeText={(text) => onChange({ bolsaFinal: digits(text).slice(-1) })}
      />
    </>
  );
}

/** Salva o que foi mudado na tela e só então segue. */
export type AfterSaving = (go: () => void) => void;

/** Pagamentos e repasses de um cartão. Tocar em um pagamento abre a correção. */
export function CardHistory({ card, before = (go) => go() }: { card: Card; before?: AfterSaving }) {
  const paid = cardPaid(card);
  return (
    <>
      {card.payments.map((p) => (
        <Tap
          key={p.id} label={`Corrigir pagamento de ${formatMoney(p.cents)}`} onPress={() => before(() => openPayment(card.id, p.id))}
          style={[s.row, { minHeight: 44 }]}
        >
          <T c={color.green} style={{ flexShrink: 1 }}>{`Pagou ${formatMoney(p.cents)} em ${formatDate(p.date)}`}</T>
          <View style={v.square}><Ionicons name="pencil" size={15} color={color.blue} /></View>
        </Tap>
      ))}
      {card.moves.map((m, i) => (
        <T key={i} v="small" c={color.orange}>{`Repassado de ${formatDate(m.from)} para ${formatDate(m.to)}`}</T>
      ))}
      {paid > 0 && isOpen(card) && <T v="strong">{`Falta ${formatMoney(cardLeft(card))}`}</T>}
    </>
  );
}

/**
 * O cartão, igual ao de papel, já pronto para preencher.
 * Com `cash`, é uma venda à vista: sem cliente e sem vencimento.
 * Com `stay`, fica na mesma tela depois de salvar: é a ficha do cliente.
 */
export function CardForm({
  cityId = '', customerId = '', cardId = '', cash = false, onlyCustomer = false, stay = false, top, children,
}: {
  cityId?: string; customerId?: string; cardId?: string; cash?: boolean; onlyCustomer?: boolean; stay?: boolean; top?: ReactNode;
  children?: (afterSaving: AfterSaving) => ReactNode;
}) {
  const today = useToday();
  const navigation = useNavigation();
  const { products, sales, cityById, customerById, cardById } = useData();
  const savedCard = cardById.get(cardId);
  const savedCustomer = customerById.get(savedCard?.customerId ?? customerId);

  const [newCustomer] = useState<Customer>(() => ({
    id: newId(), cityId, name: '', street: '', number: '', phone: '', cpf: '', bolsaFinal: '',
  }));
  const [newCard] = useState<Card>(() => ({
    id: newId(), customerId: savedCustomer?.id ?? newCustomer.id, purchaseDate: today, dueDate: addDays(today, DEFAULT_TERM_DAYS),
    lines: [], payments: [], moves: [], createdAt: Date.now(),
    ...(cash && { customerId: '', dueDate: today, cash }),
  }));
  // Só guarda o que foi mudado aqui. Assim, um pagamento feito com a tela aberta não se perde ao salvar.
  const [customerPatch, setCustomerPatch] = useState<Partial<Customer>>({});
  const [cardPatch, setCardPatch] = useState<Partial<Card>>({});
  const customer = { ...(savedCustomer ?? newCustomer), ...customerPatch };
  const card = { ...(savedCard ?? newCard), ...cardPatch };
  const [otherBlank, setOtherBlank] = useState(() => blankLine(null));
  const [error, setError] = useState('');

  // Só sai da tela depois que o aviso de "sair sem salvar" foi desligado.
  const [done, setDone] = useState<(() => void) | null>(null);
  const edited = Object.keys(customerPatch).length + Object.keys(cardPatch).length > 0;
  const changed = edited && !done;
  const finish = (go: () => void) => setDone(() => go);
  usePreventRemove(changed, ({ data }) =>
    askConfirm({
      title: 'Salvar antes de sair?', message: 'Você mudou esta tela e ainda não salvou.', action: 'Salvar e sair',
      onConfirm: () => save({ leave: () => navigation.dispatch(data.action) }),
      other: { action: 'Sair sem salvar', onPress: () => finish(() => navigation.dispatch(data.action)) },
    }),
  );
  useEffect(() => done?.(), [done]);

  const editCustomer = (patch: Partial<Customer>) => { setCustomerPatch({ ...customerPatch, ...patch }); setError(''); };
  const editCard = (patch: Partial<Card>) => { setCardPatch({ ...cardPatch, ...patch }); setError(''); };
  const setLine = (line: Line) =>
    editCard({
      lines: card.lines.some((l) => l.id === line.id) ? card.lines.map((l) => (l.id === line.id ? line : l)) : [...card.lines, line],
    });

  /** Troca as linhas de um produto pelas novas, no mesmo lugar do cartão. */
  const splitLine = (before: Line[], after: Line[]) => {
    const ids = new Set(before.map((l) => l.id));
    const at = card.lines.findIndex((l) => ids.has(l.id));
    const rest = card.lines.filter((l) => !ids.has(l.id));
    editCard({ lines: [...rest.slice(0, at), ...after, ...rest.slice(at)] });
  };

  if (cash ? cardId && !savedCard && !done : !savedCustomer && !cityById.has(customer.cityId)) return <Header title="Cadastro não encontrado" back />;

  /** `then` segue depois de salvar; `leave` sai da tela. */
  const save = ({ then, leave }: { then?: () => void; leave?: () => void } = {}) => {
    const fail = (message: string) => {
      setError(message);
      // Quem não tocou em Salvar pode estar longe do fim da tela, onde o erro aparece.
      if (leave)
        askConfirm({
          title: 'Falta uma coisa', message: `${message} Por isso ainda não foi salvo.`, action: 'Completar', onConfirm: () => {},
          other: { action: 'Sair sem salvar', onPress: () => finish(leave) },
        });
      else if (then) showToast(message);
    };
    const name = customer.name.trim().toUpperCase();
    if (!name && !cash) return fail('Escreva o nome do cliente.');
    const writes: Write[] = [];
    if (!cash && (!savedCustomer || Object.keys(customerPatch).length))
      writes.push({ kind: 'customer', data: { ...customer, name, street: customer.street.trim().toUpperCase() } });
    // Sem nenhum produto no cartão novo, salva só o cadastro do cliente.
    const noProducts = !card.lines.some((l) => l.qty || (!l.productId && l.name.trim()));
    const justCustomer = onlyCustomer || (!savedCard && writes.length > 0 && noProducts);
    if (!justCustomer) {
      const unfinished = card.lines.find((l) => !l.productId && !l.qty && l.name.trim());
      if (unfinished) return fail(`Escreva a quantidade de ${unfinished.name.trim()}.`);
      // Sem quantidade, o produto não entra no cartão.
      const lines = card.lines.filter((l) => l.qty).map((l) => ({ ...l, name: l.name.trim(), detail: l.detail.trim() }));
      if (!lines.length) return fail('Escreva a quantidade de pelo menos um produto.');
      if (lines.some((l) => !l.name)) return fail('Escreva o nome do outro produto.');
      if (lines.some((l) => !l.totalCents)) return fail('Tem produto sem valor.');
      if (card.dueDate < card.purchaseDate) return fail('O vencimento está antes da data da compra.');
      writes.push({ kind: 'card', data: upperLines({ ...card, lines }) });
      writes.push(...learnDetails(products, lines, savedCard?.lines).map((data): Write => ({ kind: 'product', data })));
    }
    const saved = () => {
      buzz.success();
      showToast(cash ? 'Venda à vista salva.' : justCustomer ? 'Cliente salvo.' : `Cartão de ${name} salvo.`);
    };
    const commit = () => {
      // Ao sair, grava só depois de desligar o aviso: gravar um cartão novo troca este formulário por outro.
      if (leave) return finish(() => { write(...writes); saved(); leave(); });
      write(...writes);
      saved();
      if (!stay) return finish(() => (savedCustomer || cash ? goBack() : router.replace(`/cliente/${customer.id}`)));
      setCustomerPatch({});
      setCardPatch({});
      then?.();
    };
    const twin = !cash && !savedCustomer && getData().customers.find(
      (c) => c.cityId === customer.cityId && normalize(c.name) === normalize(name),
    );
    if (twin)
      return askConfirm({
        title: 'Já existe esse nome', message: `${twin.name} já está em ${cityById.get(twin.cityId)?.name}. Se for a mesma pessoa, volte e abra a ficha dela.`,
        action: 'É outra pessoa, salvar', onConfirm: commit,
      });
    commit();
  };
  /** Recebi, Repassar e a correção usam o cartão salvo: se algo mudou na tela, salva antes. */
  const afterSaving: AfterSaving = (go) => (changed ? save({ then: go }) : go());

  const removeCustomer = () => {
    const mine = getData().cards.filter((c) => c.customerId === customer.id);
    askConfirm({
      title: `Excluir ${customer.name}?`, danger: true, action: 'Excluir cliente',
      message: `O cadastro e ${plural(mine.length, 'cartão', 'cartões')} serão apagados. Não dá para desfazer.`,
      onConfirm: () => finish(() => {
        // Fecha esta tela e a ficha do cliente, que deixa de existir.
        if (router.canDismiss()) router.dismiss(2);
        else router.replace('/');
        write({ kind: 'customer', data: customer, deleted: true }, ...mine.map((c): Write => ({ kind: 'card', data: c, deleted: true })));
      }),
    });
  };
  const removeCard = () =>
    askConfirm({
      title: cash ? 'Excluir esta venda?' : 'Excluir este cartão?', danger: true, action: cash ? 'Excluir venda' : 'Excluir cartão',
      message: cash ? `A venda à vista de ${formatMoney(cardTotal(card))} será apagada. Não dá para desfazer.` : `O cartão de ${formatMoney(cardTotal(card))} será apagado. Não dá para desfazer.`,
      onConfirm: () => {
        const erase = () => write({ kind: 'card', data: savedCard!, deleted: true });
        if (stay) return erase();
        finish(() => { goBack(); erase(); });
      },
    });

  const known = new Set(products.map((p) => p.id));
  const others = card.lines.filter((l) => !l.productId || !known.has(l.productId));
  const otherRows = others.some((l) => l.id === otherBlank.id) ? others : [...others, otherBlank];
  const cityName = cityById.get(customer.cityId)?.name ?? '';

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Body>
        {top}
        <View style={s.paper}>
          <Logo height={104} />
          {!cash && <CustomerFields value={customer} onChange={editCustomer} />}
          {!onlyCustomer && (
            <>
              <DateField
                label={cash ? 'Data da venda' : 'Data da compra'} value={card.purchaseDate}
                onChange={(purchaseDate) => {
                  if (cash) return editCard({ purchaseDate, dueDate: purchaseDate });
                  const automatic = card.dueDate === addDays(card.purchaseDate, DEFAULT_TERM_DAYS);
                  editCard({ purchaseDate, ...(automatic && { dueDate: addDays(purchaseDate, DEFAULT_TERM_DAYS) }) });
                }}
              />
              {!cash && <DateField label="Data do vencimento" value={card.dueDate} onChange={(dueDate) => editCard({ dueDate })} />}
              <View style={v.head}>
                <T v="small" c={color.muted} style={[s.cardLabel, { width: 44, textAlign: 'center' }]}>Und</T>
                <T v="small" c={color.muted} style={[s.cardLabel, { flex: 1 }]}>Produto</T>
                <T v="small" c={color.muted} style={s.cardLabel}>Valor</T>
              </View>
              {products.map((p) => (
                <ProductItem
                  key={p.id} product={p} lines={card.lines.filter((l) => l.productId === p.id)}
                  options={detailOptions(sales, p, customer.id)} onChange={setLine} onSplit={splitLine}
                />
              ))}
              {otherRows.map((l) => (
                <LineRow key={l.id} line={l} price={productFor(products, l.name)?.priceCents ?? 0} onChange={setLine} onSplit={splitLine} />
              ))}
              {otherRows.every((l) => l.qty) && (
                <Tap onPress={() => setOtherBlank(blankLine(null))} label="Outro produto" style={{ paddingTop: 12, alignSelf: 'flex-start' }}>
                  <T v="strong" c={color.blue}>+ Outro produto</T>
                </Tap>
              )}
              <View style={v.total}>
                <T v="heading">Total</T>
                <T v="heading">{formatMoney(cardTotal(card))}</T>
              </View>
              {savedCard && !cash && <CardHistory card={savedCard} before={afterSaving} />}
            </>
          )}
        </View>
        {!!error && <T v="strong" c={color.red} accessibilityLiveRegion="polite">{error}</T>}
        <Btn title={cash ? 'Salvar venda' : onlyCustomer ? 'Salvar cliente' : 'Salvar cartão'} onPress={() => save()} />
        {stay && savedCard && savedCustomer && (
          <View style={s.row}>
            <Btn compact title="Recebi" icon="checkmark" tone="success" style={{ flex: 1 }} onPress={() => afterSaving(() => openReceive(card.id))} />
            <Btn compact title="Repassar" tone="warn" style={{ flex: 1 }} onPress={() => afterSaving(() => openPostpone(card.id))} />
            <IconBtn
              icon="logo-whatsapp" label="WhatsApp"
              onPress={() => writeMessage(savedCustomer, getData().open.find((e) => e.card.id === card.id)?.card)}
            />
          </View>
        )}
        {onlyCustomer && savedCustomer && (
          <View style={s.row}>
            {!!savedCustomer.phone && <Btn compact title="Ligar" icon="call" tone="plain" style={{ flex: 1 }} onPress={() => call(savedCustomer)} />}
            <Btn compact title="Abrir no mapa" icon="map" tone="plain" style={{ flex: 1 }} onPress={() => openMap(savedCustomer, cityName)} />
          </View>
        )}
        {children?.(afterSaving)}
        {onlyCustomer && <Btn title="Excluir cliente" icon="trash-outline" tone="plain" onPress={removeCustomer} />}
        {savedCard && !onlyCustomer && (
          <Tap onPress={removeCard} label={cash ? 'Excluir venda' : 'Excluir cartão'} style={{ padding: 10, alignSelf: 'center' }}>
            <T v="strong" c={color.red}>{cash ? 'Excluir esta venda' : 'Excluir este cartão'}</T>
          </Tap>
        )}
      </Body>
    </KeyboardAvoidingView>
  );
}

const v = StyleSheet.create({
  head: { flexDirection: 'row', gap: 6, paddingTop: 14, paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: color.line },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  qty: { width: 44, paddingHorizontal: 4, textAlign: 'center', fontFamily: font.strong },
  // O tipo fica sempre ao lado do nome: nos nomes compridos, a letra diminui.
  product: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { minHeight: 50, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  square: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  detail: {
    flex: 1, minHeight: 36, borderRadius: 8, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.surface,
    paddingHorizontal: 5, paddingVertical: 4, justifyContent: 'center',
  },
  total: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, paddingBottom: 4 },
});
