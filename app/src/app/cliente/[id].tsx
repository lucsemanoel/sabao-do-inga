import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CardForm, CardHistory, type AfterSaving } from '../../components/CardForm';
import { Btn, Header, IconBtn, s, T, Tag, Tap } from '../../components/ui';
import { cardLeft, cardTotal, formatDate, formatMoney, isOpen, lineLabel, type Card } from '../../lib/domain';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';
import { openPostpone, openReceive } from '../../lib/ui-store';

/** Um cartão guardado. */
function SavedCard({ card, before }: { card: Card; before: AfterSaving }) {
  const today = useToday();
  const open = isOpen(card);
  return (
    <View style={[s.paper, { gap: 10 }]}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <View>
          <T v="small" c={color.muted}>{`Compra ${formatDate(card.purchaseDate)}`}</T>
          {open
            ? <T v="strong" c={card.dueDate < today ? color.red : color.ink}>{`Vencimento ${formatDate(card.dueDate)}`}</T>
            : <Tag tone="green">Pago</Tag>}
        </View>
        <IconBtn icon="pencil" label="Editar cartão" onPress={() => router.push({ pathname: '/venda', params: { cardId: card.id } })} />
      </View>
      <View>
        {card.lines.map((l) => (
          <View key={l.id} style={k.line}>
            <T v="strong" c={color.blue} style={{ width: 30 }}>{l.qty}</T>
            <T style={{ flex: 1 }}>{lineLabel(l)}</T>
            <T>{formatMoney(l.totalCents)}</T>
          </View>
        ))}
        <View style={[s.row, { justifyContent: 'space-between', paddingTop: 10 }]}>
          <T v="strong">Total</T>
          <T v="heading">{formatMoney(cardTotal(card))}</T>
        </View>
      </View>
      <CardHistory card={card} before={before} />
      {open && (
        <View style={s.row}>
          <Btn compact title="Recebi" icon="checkmark" tone="success" style={{ flex: 1 }} onPress={() => openReceive(card.id)} />
          <Btn compact title="Repassar" tone="warn" style={{ flex: 1 }} onPress={() => openPostpone(card.id)} />
        </View>
      )}
    </View>
  );
}

export default function Cliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customerById, cityById, cards } = useData();
  const [history, setHistory] = useState(false);
  const customer = customerById.get(id);
  if (!customer) return <Header title="Cliente não encontrado" back />;

  // Os cartões já vêm do mais novo para o mais antigo. Se está tudo pago, em cima fica um cartão novo em branco.
  const mine = cards.filter((c) => c.customerId === id);
  const [main, ...others] = mine.filter(isOpen);
  const paid = mine.filter((c) => !isOpen(c));
  const owed = [main, ...others].reduce((n, c) => n + (c ? cardLeft(c) : 0), 0);

  return (
    <View style={{ flex: 1 }}>
      <Header
        back
        title={customer.name}
        subtitle={[cityById.get(customer.cityId)?.name, owed ? `deve ${formatMoney(owed)}` : 'nada a receber'].filter(Boolean).join(' · ')}
        right={
          <IconBtn icon="pencil" label="Editar cliente" tint="#fff" bg="#ffffff22"
            onPress={() => router.push({ pathname: '/venda', params: { customerId: id, only: 'customer' } })} />
        }
      />
      <CardForm
        key={main?.id ?? 'novo'} stay customerId={id} cardId={main?.id}
        top={main
          ? <Btn title="Nova compra (cartão novo)" icon="add" tone="plain" onPress={() => router.push({ pathname: '/venda', params: { customerId: id } })} />
          : <T v="heading">Cartão novo</T>}
      >
        {(before) => (
          <>
            {!!others.length && <T v="heading" style={{ marginTop: 8 }}>Outros cartões em aberto</T>}
            {others.map((card) => <SavedCard key={card.id} card={card} before={before} />)}
            {!!paid.length && (
              <Tap label="Cartões pagos" onPress={() => setHistory(!history)} style={{ padding: 10, alignItems: 'center' }}>
                <T v="strong" c={color.blue}>{history ? 'Esconder cartões pagos' : `Ver cartões pagos (${paid.length})`}</T>
              </Tap>
            )}
            {history && paid.map((card) => <SavedCard key={card.id} card={card} before={before} />)}
          </>
        )}
      </CardForm>
    </View>
  );
}

const k = StyleSheet.create({
  line: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line, gap: 6 },
});
