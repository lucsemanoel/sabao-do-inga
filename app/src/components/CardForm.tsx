import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { call, openMap, writeMessage } from '../lib/contact';
import {
  addDays, cardLeft, cardPaid, cardTotal, DEFAULT_TERM_DAYS, detailOptions, digits, formatDate, formatMoney, isOpen, maskCpf,
  maskPhone, normalize, plural, productFor, upperLines, withQty, type Card, type Customer, type Line, type Product,
} from '../lib/domain';
import { getData, newId, useData, useToday, write, type Write } from '../lib/store';
import { color, font } from '../lib/theme';
import { askConfirm, buzz, openPostpone, openReceive, showToast } from '../lib/ui-store';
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
        label="Ou escreva outro" autoCapitalize="characters" autoFocus={!options.length} value={text}
        onChangeText={setText} returnKeyType="done" onSubmitEditing={done}
      />
      <Btn title="Pronto" onPress={done} />
    </>
  );
}

/** Uma linha do cartão: escreve a quantidade no quadradinho e o valor aparece sozinho. */
function LineRow({ line, price, options = [], onChange }: { line: Line; price: number; options?: string[]; onChange: (line: Line) => void }) {
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  // Guarda o preço de cada um, para não se perder enquanto a quantidade é apagada e escrita de novo.
  const [unit, setUnit] = useState(line.qty ? line.totalCents / line.qty : 0);
  const [choosing, setChoosing] = useState(false);
  const each = unit || price;
  const name = line.name || 'outro produto';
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
            accessibilityRole="button" accessibilityLabel={line.qty ? `Escolher o tipo de ${name}` : name} style={v.name}
          >
            <T style={{ fontSize: 16, flexShrink: 1 }}>{line.name}</T>
            {!!line.qty && !line.detail && <View style={v.square}><Ionicons name="pencil" size={15} color={color.blue} /></View>}
          </Pressable>
          {!!line.qty && !!line.detail && (
            <Tap onPress={() => setChoosing(true)} label={`Trocar o tipo de ${name}`} style={v.detail}>
              <T v="strong" style={{ fontSize: 15 }}>{line.detail}</T>
            </Tap>
          )}
          <Sheet open={choosing} onClose={() => setChoosing(false)} title={`Qual ${line.name}?`}>
            <DetailPicker
              value={line.detail} options={options}
              onDone={(detail) => { onChange({ ...line, detail }); setChoosing(false); }}
            />
          </Sheet>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <Field
            label="Nome do produto" hideLabel grow autoCapitalize="characters" placeholder="Outro produto" value={line.name}
            inputStyle={{ paddingHorizontal: 8 }}
            onChangeText={(text) => onChange({ ...line, name: text })}
            // Escreveu a quantidade antes do nome: o preço entra quando o nome fica pronto.
            onBlur={() => { if (line.qty && !line.totalCents && each) onChange(withQty(line, line.qty, each)); }}
          />
        </View>
      )}
      <View style={{ width: 86 }}>
        <MoneyField
          label={`Valor de ${name}`} hideLabel placeholder="" cents={line.totalCents} inputStyle={{ paddingHorizontal: 8 }}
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

function ProductItem({ product, lines, options, onChange }: { product: Product; lines: Line[]; options: string[]; onChange: (line: Line) => void }) {
  // A linha vazia já nasce com id: ao digitar, ela entra no cartão sem fechar o teclado.
  const [blank] = useState(() => blankLine(product));
  return (lines.length ? lines : [blank]).map((line) => (
    <LineRow key={line.id} line={line} price={product.priceCents} options={options} onChange={onChange} />
  ));
}

function CustomerFields({ value, onChange }: { value: Customer; onChange: (patch: Partial<Customer>) => void }) {
  return (
    <>
      <Field inline grow label="Cliente" value={value.name} autoCapitalize="words" onChangeText={(name) => onChange({ name })} />
      <Field inline grow label="Rua" value={value.street} autoCapitalize="words" onChangeText={(street) => onChange({ street })} />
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

/** Pagamentos e repasses de um cartão. */
export function CardHistory({ card }: { card: Card }) {
  const paid = cardPaid(card);
  return (
    <>
      {card.payments.map((p) => (
        <T key={p.id} v="small" c={color.green}>{`Pagou ${formatMoney(p.cents)} em ${formatDate(p.date)}`}</T>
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
 * Com `stay`, fica na mesma tela depois de salvar: é a ficha do cliente.
 */
export function CardForm({
  cityId = '', customerId = '', cardId = '', onlyCustomer = false, stay = false, top, children,
}: {
  cityId?: string; customerId?: string; cardId?: string; onlyCustomer?: boolean; stay?: boolean; top?: ReactNode; children?: ReactNode;
}) {
  const today = useToday();
  const navigation = useNavigation();
  const { products, cards, cityById, customerById, cardById } = useData();
  const savedCard = cardById.get(cardId);
  const savedCustomer = customerById.get(savedCard?.customerId ?? customerId);

  const [newCustomer] = useState<Customer>(() => ({
    id: newId(), cityId, name: '', street: '', number: '', phone: '', cpf: '', bolsaFinal: '',
  }));
  const [newCard] = useState<Card>(() => ({
    id: newId(), customerId: savedCustomer?.id ?? newCustomer.id, purchaseDate: today, dueDate: addDays(today, DEFAULT_TERM_DAYS),
    lines: [], payments: [], moves: [], createdAt: Date.now(),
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
      title: 'Sair sem salvar?', message: 'O que você preencheu nesta tela vai se perder.', action: 'Sair sem salvar', danger: true,
      onConfirm: () => finish(() => navigation.dispatch(data.action)),
    }),
  );
  useEffect(() => done?.(), [done]);

  const editCustomer = (patch: Partial<Customer>) => { setCustomerPatch({ ...customerPatch, ...patch }); setError(''); };
  const editCard = (patch: Partial<Card>) => { setCardPatch({ ...cardPatch, ...patch }); setError(''); };
  const setLine = (line: Line) =>
    editCard({
      lines: card.lines.some((l) => l.id === line.id) ? card.lines.map((l) => (l.id === line.id ? line : l)) : [...card.lines, line],
    });

  if (!savedCustomer && !cityById.has(customer.cityId)) return <Header title="Cadastro não encontrado" back />;

  const save = (then?: () => void) => {
    const name = customer.name.trim();
    if (!name) return setError('Escreva o nome do cliente.');
    const writes: Write[] = [];
    if (!savedCustomer || Object.keys(customerPatch).length)
      writes.push({ kind: 'customer', data: { ...customer, name, street: customer.street.trim() } });
    // Na ficha sem cartão aberto, dá para corrigir só o cadastro.
    const justCustomer = onlyCustomer || (stay && !savedCard && writes.length > 0 && !Object.keys(cardPatch).length);
    if (!justCustomer) {
      const unfinished = card.lines.find((l) => !l.productId && !l.qty && l.name.trim());
      if (unfinished) return setError(`Escreva a quantidade de ${unfinished.name.trim()}.`);
      // Sem quantidade, o produto não entra no cartão.
      const lines = card.lines.filter((l) => l.qty).map((l) => ({ ...l, name: l.name.trim(), detail: l.detail.trim() }));
      if (!lines.length) return setError('Escreva a quantidade de pelo menos um produto.');
      if (lines.some((l) => !l.name)) return setError('Escreva o nome do outro produto.');
      if (lines.some((l) => !l.totalCents)) return setError('Tem produto sem valor.');
      if (card.dueDate < card.purchaseDate) return setError('O vencimento está antes da data da compra.');
      writes.push({ kind: 'card', data: upperLines({ ...card, lines }) });
    }
    const commit = () => {
      write(...writes);
      buzz.success();
      showToast(justCustomer ? 'Cliente salvo.' : `Cartão de ${name} salvo.`);
      if (!stay) return finish(() => (savedCustomer ? goBack() : router.replace(`/cliente/${customer.id}`)));
      setCustomerPatch({});
      setCardPatch({});
      then?.();
    };
    const twin = !savedCustomer && getData().customers.find(
      (c) => c.cityId === customer.cityId && normalize(c.name) === normalize(name),
    );
    if (twin)
      return askConfirm({
        title: 'Já existe esse nome', message: `${twin.name} já está em ${cityById.get(twin.cityId)?.name}. Se for a mesma pessoa, volte e abra a ficha dela.`,
        action: 'É outra pessoa, salvar', onConfirm: commit,
      });
    commit();
  };
  /** Recebi e Repassar usam o cartão salvo: se algo mudou na tela, salva antes. */
  const afterSaving = (go: () => void) => (changed ? save(go) : go());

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
      title: 'Excluir este cartão?', danger: true, action: 'Excluir cartão',
      message: `O cartão de ${formatMoney(cardTotal(card))} será apagado. Não dá para desfazer.`,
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
          <CustomerFields value={customer} onChange={editCustomer} />
          {!onlyCustomer && (
            <>
              <DateField
                label="Data da compra" value={card.purchaseDate}
                onChange={(purchaseDate) => {
                  const automatic = card.dueDate === addDays(card.purchaseDate, DEFAULT_TERM_DAYS);
                  editCard({ purchaseDate, ...(automatic && { dueDate: addDays(purchaseDate, DEFAULT_TERM_DAYS) }) });
                }}
              />
              <DateField label="Vencimento" value={card.dueDate} onChange={(dueDate) => editCard({ dueDate })} />
              <View style={v.head}>
                <T v="small" c={color.muted} style={[s.cardLabel, { width: 50, textAlign: 'center' }]}>Und</T>
                <T v="small" c={color.muted} style={[s.cardLabel, { flex: 1 }]}>Produto</T>
                <T v="small" c={color.muted} style={s.cardLabel}>Valor</T>
              </View>
              {products.map((p) => (
                <ProductItem
                  key={p.id} product={p} lines={card.lines.filter((l) => l.productId === p.id)}
                  options={detailOptions(cards, p.id, customer.id)} onChange={setLine}
                />
              ))}
              {otherRows.map((l) => (
                <LineRow key={l.id} line={l} price={productFor(products, l.name)?.priceCents ?? 0} onChange={setLine} />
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
              {savedCard && <CardHistory card={savedCard} />}
            </>
          )}
        </View>
        {!!error && <T v="strong" c={color.red} accessibilityLiveRegion="polite">{error}</T>}
        <Btn title={onlyCustomer ? 'Salvar cliente' : 'Salvar cartão'} onPress={() => save()} />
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
        {children}
        {onlyCustomer && <Btn title="Excluir cliente" icon="trash-outline" tone="plain" onPress={removeCustomer} />}
        {savedCard && !onlyCustomer && (
          <Tap onPress={removeCard} label="Excluir cartão" style={{ padding: 10, alignSelf: 'center' }}>
            <T v="strong" c={color.red}>Excluir este cartão</T>
          </Tap>
        )}
      </Body>
    </KeyboardAvoidingView>
  );
}

const v = StyleSheet.create({
  head: { flexDirection: 'row', gap: 8, paddingTop: 14, paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: color.line },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  qty: { width: 50, paddingHorizontal: 4, textAlign: 'center', fontFamily: font.strong },
  // O tipo fica ao lado do nome; só desce quando o nome do produto é comprido.
  product: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
  name: { minHeight: 50, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  square: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  detail: {
    flexGrow: 1, flexShrink: 1, flexBasis: 70, minHeight: 36, borderRadius: 8, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.surface,
    paddingHorizontal: 7, paddingVertical: 4, justifyContent: 'center',
  },
  total: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, paddingBottom: 4 },
});
