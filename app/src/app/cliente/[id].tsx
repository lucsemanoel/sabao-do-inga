import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Btn, Header, IconBtn, Panel, s, T, Tag, Tap } from '../../components/ui';
import { Logo } from '../../components/Logo';
import { call, openMap, writeMessage } from '../../lib/contact';
import {
  cardLeft, cardPaid, cardTotal, formatDate, formatMoney, isOpen, lineLabel, usualItems, type Card,
} from '../../lib/domain';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';
import { openPostpone, openReceive } from '../../lib/ui-store';

function CardView({ card }: { card: Card }) {
  const today = useToday();
  const open = isOpen(card);
  const paid = cardPaid(card);
  return (
    <Panel>
      <Logo height={76} />
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <View>
          <T v="small" c={color.muted}>{`Compra ${formatDate(card.purchaseDate)}`}</T>
          {open
            ? <T v="strong" c={card.dueDate < today ? color.red : color.ink}>{`Vencimento ${formatDate(card.dueDate)}`}</T>
            : <Tag tone="green">Pago</Tag>}
        </View>
        <IconBtn
          icon="pencil" label="Editar cartão"
          onPress={() => router.push({ pathname: '/venda', params: { cardId: card.id } })}
        />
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
      {card.payments.map((p) => (
        <T key={p.id} v="small" c={color.green}>{`Pagou ${formatMoney(p.cents)} em ${formatDate(p.date)}`}</T>
      ))}
      {card.moves.map((m, i) => (
        <T key={i} v="small" c={color.orange}>{`Repassado de ${formatDate(m.from)} para ${formatDate(m.to)}`}</T>
      ))}
      {open && (
        <>
          {paid > 0 && <T v="strong">{`Falta ${formatMoney(cardLeft(card))}`}</T>}
          <View style={s.row}>
            <Btn compact title="Recebi" icon="checkmark" tone="success" style={{ flex: 1 }} onPress={() => openReceive(card.id)} />
            <Btn compact title="Repassar" tone="warn" style={{ flex: 1 }} onPress={() => openPostpone(card.id)} />
          </View>
        </>
      )}
    </Panel>
  );
}

export default function Cliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customerById, cityById, cards } = useData();
  const [history, setHistory] = useState(false);
  const customer = customerById.get(id);
  if (!customer) return <Header title="Cliente não encontrado" back />;

  const city = cityById.get(customer.cityId)?.name ?? '';
  const mine = cards.filter((c) => c.customerId === id);
  const open = mine.filter(isOpen).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = mine.filter((c) => !isOpen(c));
  const usual = usualItems(mine);
  const address = [customer.street, customer.number].filter(Boolean).join(', ');

  return (
    <View style={{ flex: 1 }}>
      <Header
        back
        title={customer.name}
        subtitle={[address, city].filter(Boolean).join(' · ')}
        right={
          <IconBtn icon="pencil" label="Editar cliente" tint="#fff" bg="#ffffff22"
            onPress={() => router.push({ pathname: '/venda', params: { customerId: id, only: 'customer' } })} />
        }
      >
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <View>
            <T v="small" c="#C5DDF1">Deve ao todo</T>
            <T v="title" c="#fff">{formatMoney(open.reduce((n, c) => n + cardLeft(c), 0))}</T>
          </View>
          <View style={s.row}>
            <IconBtn icon="logo-whatsapp" label="WhatsApp" onPress={() => writeMessage(customer, open[0])} />
            {!!customer.phone && <IconBtn icon="call" label="Ligar" onPress={() => call(customer)} />}
            <IconBtn icon="map" label="Abrir no mapa" onPress={() => openMap(customer, city)} />
          </View>
        </View>
      </Header>
      <Body>
        <Btn title="Nova compra (cartão novo)" icon="add" onPress={() => router.push({ pathname: '/venda', params: { customerId: id } })} />
        {(!!usual.length || !!customer.bolsaFinal || !!customer.phone || !!customer.cpf) && (
          <Panel>
            {!!usual.length && (
              <View style={{ gap: 8 }}>
                <T v="small" c={color.muted}>Costuma levar</T>
                <View style={s.wrap}>{usual.map((l) => <Tag key={l.id + l.name}>{lineLabel(l)}</Tag>)}</View>
              </View>
            )}
            {!!customer.bolsaFinal && <T>Cartão do Bolsa Família final <T v="strong">{customer.bolsaFinal}</T></T>}
            {!!customer.phone && <T>Tel <T v="strong">{customer.phone}</T></T>}
            {!!customer.cpf && <T>CPF <T v="strong">{customer.cpf}</T></T>}
          </Panel>
        )}
        {open.map((card) => <CardView key={card.id} card={card} />)}
        {!open.length && <T c={color.muted} style={{ textAlign: 'center' }}>Nenhum cartão em aberto.</T>}
        {!!paid.length && (
          <Tap label="Cartões pagos" onPress={() => setHistory(!history)} style={{ padding: 10, alignItems: 'center' }}>
            <T v="strong" c={color.blue}>{history ? 'Esconder cartões pagos' : `Ver cartões pagos (${paid.length})`}</T>
          </Tap>
        )}
        {history && paid.map((card) => <CardView key={card.id} card={card} />)}
      </Body>
    </View>
  );
}

const k = StyleSheet.create({
  line: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line, gap: 6 },
});
