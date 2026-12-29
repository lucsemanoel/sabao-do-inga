import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateField } from '../components/Calendar';
import { Body, Btn, Chip, Field, goBack, Header, IconBtn, MoneyField, Panel, s, T, Tap } from '../components/ui';
import {
  addDays, cardTotal, DEFAULT_TERM_DAYS, detailSuggestions, formatMoney, maskCpf, maskPhone, normalize, plural, withQty,
  type Card, type Customer, type Line, type Product,
} from '../lib/domain';
import { getData, newId, useData, useToday, write, type Write } from '../lib/store';
import { color } from '../lib/theme';
import { askConfirm, buzz, showToast } from '../lib/ui-store';

type Params = { cityId?: string; customerId?: string; cardId?: string; only?: 'customer' };

function LineEditor({
  line, price, suggestions, onChange,
}: { line: Line; price: number; suggestions: string[]; onChange: (line: Line | null) => void }) {
  const step = (by: number) => {
    const qty = line.qty + by;
    onChange(qty > 0 ? withQty(line, qty, price) : null);
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={[s.row, { alignItems: 'flex-end' }]}>
        <View style={v.stepper}>
          <IconBtn icon={line.qty > 1 ? 'remove' : 'trash-outline'} label="Tirar um" onPress={() => step(-1)} />
          <T v="heading" style={{ minWidth: 30, textAlign: 'center' }}>{line.qty}</T>
          <IconBtn icon="add" label="Mais um" onPress={() => step(1)} />
        </View>
        <View style={{ flex: 1 }}>
          <MoneyField label="Valor" cents={line.totalCents} onChange={(totalCents) => onChange({ ...line, totalCents })} />
        </View>
      </View>
      {line.productId ? (
        <>
          <Field
            label={`Qual ${line.name.toLowerCase()}?`}
            placeholder="Ex.: Ariel, coco, flor de pera"
            value={line.detail}
            onChangeText={(detail) => onChange({ ...line, detail })}
          />
          {!line.detail && !!suggestions.length && (
            <View style={s.wrap}>
              {suggestions.map((x) => <Chip key={x} title={x} onPress={() => onChange({ ...line, detail: x })} />)}
            </View>
          )}
        </>
      ) : (
        <Field label="Nome do produto" value={line.name} onChangeText={(name) => onChange({ ...line, name })} />
      )}
    </View>
  );
}

function ProductItem({
  product, lines, suggestions, onAdd, onChange,
}: {
  product: Product; lines: Line[]; suggestions: string[]; onAdd: () => void;
  onChange: (id: string, line: Line | null) => void;
}) {
  if (!lines.length)
    return (
      <Tap onPress={onAdd} label={`Adicionar ${product.name}`} style={v.product}>
        <T style={{ flex: 1, fontSize: 17 }}>{product.name}</T>
        <T c={color.muted}>{formatMoney(product.priceCents)}</T>
        <Ionicons name="add-circle" size={30} color={color.blue} />
      </Tap>
    );
  return (
    <View style={v.selected}>
      <T v="heading">{product.name}</T>
      {lines.map((line) => (
        <LineEditor key={line.id} line={line} price={product.priceCents} suggestions={suggestions} onChange={(l) => onChange(line.id, l)} />
      ))}
      <Tap onPress={onAdd} label={`Outro tipo de ${product.name}`} style={{ paddingVertical: 8, alignSelf: 'flex-start' }}>
        <T v="strong" c={color.blue}>+ Outro tipo de {product.name.toLowerCase()}</T>
      </Tap>
    </View>
  );
}

function CustomerFields({ value, onChange }: { value: Customer; onChange: (patch: Partial<Customer>) => void }) {
  return (
    <Panel>
      <Field label="Cliente" value={value.name} autoCapitalize="words" onChangeText={(name) => onChange({ name })} />
      <View style={s.row}>
        <View style={{ flex: 2.4 }}>
          <Field label="Rua" value={value.street} autoCapitalize="words" onChangeText={(street) => onChange({ street })} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Número" value={value.number} keyboardType="number-pad" onChangeText={(number) => onChange({ number })} />
        </View>
      </View>
      <Field
        label="Tel" value={value.phone} placeholder="(83) 90000-0000" keyboardType="number-pad" inputMode="numeric"
        onChangeText={(phone) => onChange({ phone: maskPhone(phone) })}
      />
      <Field
        label="CPF" value={value.cpf} keyboardType="number-pad" inputMode="numeric"
        onChangeText={(cpf) => onChange({ cpf: maskCpf(cpf) })}
      />
      <View style={{ gap: 8 }}>
        <T v="small" c={color.muted}>Cartão do Bolsa Família final</T>
        <View style={v.digits}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((n) => {
            const on = value.bolsaFinal === n;
            return (
              <Tap
                key={n} label={`Final ${n}`} selected={on} style={[v.digit, on && { backgroundColor: color.blue }]}
                onPress={() => onChange({ bolsaFinal: on ? '' : n })}
              >
                <T v="strong" c={on ? '#fff' : color.blue}>{n}</T>
              </Tap>
            );
          })}
        </View>
      </View>
    </Panel>
  );
}

export default function Venda() {
  const params = useLocalSearchParams<Params>();
  const today = useToday();
  const { bottom } = useSafeAreaInsets();
  const navigation = useNavigation();
  const { products, cards, cityById, customerById, cardById } = useData();

  const savedCard = params.cardId ? cardById.get(params.cardId) : undefined;
  const savedCustomer = customerById.get(savedCard?.customerId ?? params.customerId ?? '');
  const onlyCustomer = params.only === 'customer';
  const showCustomer = onlyCustomer || !savedCustomer;

  const [customer, setCustomer] = useState<Customer>(() => savedCustomer ?? {
    id: newId(), cityId: params.cityId ?? '', name: '', street: '', number: '', phone: '', cpf: '', bolsaFinal: '',
  });
  const [card, setCard] = useState<Card>(() => savedCard ?? {
    id: newId(), customerId: customer.id, purchaseDate: today, dueDate: addDays(today, DEFAULT_TERM_DAYS),
    lines: [], payments: [], moves: [],
  });
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');


  // Só sai da tela depois que o aviso de "sair sem salvar" foi desligado.
  const [done, setDone] = useState<(() => void) | null>(null);
  useEffect(() => {
    if (done && !changed) done();
  }, [done, changed]);
  const finish = (go: () => void) => {
    setChanged(false);
    setDone(() => go);
  };
  usePreventRemove(changed, ({ data }) =>
    askConfirm({
      title: 'Sair sem salvar?', message: 'O que você preencheu nesta tela vai se perder.', action: 'Sair sem salvar', danger: true,
      onConfirm: () => finish(() => navigation.dispatch(data.action)),
    }),
  );

  const editCustomer = (patch: Partial<Customer>) => { setCustomer({ ...customer, ...patch }); setChanged(true); setError(''); };
  const editCard = (patch: Partial<Card>) => { setCard({ ...card, ...patch }); setChanged(true); setError(''); };
  const setLine = (id: string, line: Line | null) =>
    editCard({ lines: card.lines.flatMap((l) => (l.id !== id ? [l] : line ? [line] : [])) });
  const addLine = (product: Product | null) =>
    editCard({
      lines: [...card.lines, {
        id: newId(), productId: product?.id ?? null, name: product?.name ?? '', detail: '',
        qty: 1, totalCents: product?.priceCents ?? 0,
      }],
    });

  if (!savedCustomer && !cityById.has(customer.cityId)) return <Header title="Cadastro não encontrado" back />;

  const save = () => {
    const name = customer.name.trim();
    if (!name) return setError('Escreva o nome do cliente.');
    const writes: Write[] = [];
    if (showCustomer) writes.push({ kind: 'customer', data: { ...customer, name, street: customer.street.trim() } });
    if (!onlyCustomer) {
      const lines = card.lines.map((l) => ({ ...l, name: l.name.trim(), detail: l.detail.trim() }));
      if (!lines.length) return setError('Toque em um produto para colocar no cartão.');
      if (lines.some((l) => !l.name)) return setError('Escreva o nome do outro produto.');
      if (lines.some((l) => !l.totalCents)) return setError('Tem produto sem valor.');
      if (card.dueDate < card.purchaseDate) return setError('O vencimento está antes da data da compra.');
      writes.push({ kind: 'card', data: { ...card, lines } });
    }
    const commit = () => {
      write(...writes);
      buzz.success();
      showToast(onlyCustomer ? 'Cliente salvo.' : `Cartão de ${name} salvo.`);
      finish(() => (savedCustomer ? goBack() : router.replace(`/cliente/${customer.id}`)));
    };
    const twin = !savedCustomer && getData().customers.find(
      (c) => c.cityId === customer.cityId && normalize(c.name) === normalize(name),
    );
    if (twin)
      return askConfirm({
        title: 'Já existe esse nome', message: `${twin.name} já está em ${cityById.get(twin.cityId)?.name}. Se for a mesma pessoa, volte e use "Nova compra".`,
        action: 'É outra pessoa, salvar', onConfirm: commit,
      });
    commit();
  };

  const remove = () => {
    if (onlyCustomer) {
      const mine = getData().cards.filter((c) => c.customerId === customer.id);
      return askConfirm({
        title: `Excluir ${customer.name}?`, danger: true, action: 'Excluir cliente',
        message: `O cadastro e ${plural(mine.length, 'cartão', 'cartões')} serão apagados. Não dá para desfazer.`,
        onConfirm: () => finish(() => {
          // Fecha esta tela e a ficha do cliente, que deixa de existir.
          if (router.canDismiss()) router.dismiss(2);
          else router.replace('/');
          write({ kind: 'customer', data: customer, deleted: true }, ...mine.map((c): Write => ({ kind: 'card', data: c, deleted: true })));
        }),
      });
    }
    askConfirm({
      title: 'Excluir este cartão?', danger: true, action: 'Excluir cartão',
      message: `O cartão de ${formatMoney(cardTotal(card))} será apagado. Não dá para desfazer.`,
      onConfirm: () => finish(() => { goBack(); write({ kind: 'card', data: savedCard!, deleted: true }); }),
    });
  };

  const known = new Set(products.map((p) => p.id));
  const others = card.lines.filter((l) => !l.productId || !known.has(l.productId));
  const cityName = cityById.get(customer.cityId)?.name;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Header
        back
        title={onlyCustomer ? 'Editar cliente' : savedCard ? 'Editar cartão' : savedCustomer ? 'Nova compra' : 'Cliente novo'}
        subtitle={[savedCustomer?.name, cityName].filter(Boolean).join(' · ')}
      />
      <Body>
        {showCustomer && <CustomerFields value={customer} onChange={editCustomer} />}
        {!onlyCustomer && (
          <>
            <Panel>
              <View style={s.row}>
                <DateField
                  label="Data da compra" value={card.purchaseDate}
                  onChange={(purchaseDate) => {
                    const automatic = card.dueDate === addDays(card.purchaseDate, DEFAULT_TERM_DAYS);
                    editCard({ purchaseDate, ...(automatic && { dueDate: addDays(purchaseDate, DEFAULT_TERM_DAYS) }) });
                  }}
                />
                <DateField label="Vencimento" value={card.dueDate} onChange={(dueDate) => editCard({ dueDate })} />
              </View>
            </Panel>
            <Panel style={{ gap: 0, paddingVertical: 8 }}>
              {products.map((p) => (
                <ProductItem
                  key={p.id} product={p} lines={card.lines.filter((l) => l.productId === p.id)}
                  suggestions={detailSuggestions(cards, p.id, customer.id)}
                  onAdd={() => addLine(p)} onChange={setLine}
                />
              ))}
              {others.map((l) => (
                <View key={l.id} style={v.selected}>
                  <LineEditor line={l} price={0} suggestions={[]} onChange={(x) => setLine(l.id, x)} />
                </View>
              ))}
              <Tap onPress={() => addLine(null)} label="Outro produto" style={{ paddingVertical: 14 }}>
                <T v="strong" c={color.blue}>+ Outro produto</T>
              </Tap>
            </Panel>
          </>
        )}
        {(savedCard || onlyCustomer) && (
          <Btn title={onlyCustomer ? 'Excluir cliente' : 'Excluir cartão'} icon="trash-outline" tone="plain" onPress={remove} />
        )}
      </Body>
      <View style={[v.footer, { paddingBottom: bottom + 12 }]}>
        <View style={[s.column, { gap: 8 }]}>
          {!!error && <T v="strong" c={color.red} accessibilityLiveRegion="polite">{error}</T>}
          <View style={s.row}>
            {!onlyCustomer && (
              <View style={{ minWidth: 118 }}>
                <T v="small" c={color.muted}>Total</T>
                <T v="title">{formatMoney(cardTotal(card))}</T>
              </View>
            )}
            <Btn title={onlyCustomer ? 'Salvar cliente' : 'Salvar cartão'} style={{ flex: 1 }} onPress={save} />
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const v = StyleSheet.create({
  product: { ...s.row, minHeight: 58, borderBottomWidth: 1, borderBottomColor: color.line },
  selected: {
    gap: 14, marginHorizontal: -8, marginVertical: 6, padding: 12, borderRadius: 14,
    backgroundColor: '#F2F8FD', borderWidth: 1.5, borderColor: '#B9D7EF',
  },
  stepper: { ...s.row, gap: 4 },
  digits: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  digit: {
    width: '17.6%', minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.blueSoft,
  },
  footer: { backgroundColor: color.surface, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12 },
});
