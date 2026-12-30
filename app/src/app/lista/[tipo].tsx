import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { Body, Empty, Header, Panel, s, T, Tap } from '../../components/ui';
import {
  cardLeft, daysBetween, formatDate, formatMoney, groupMoved, groupRoute, MONTHS, plural, receivedByCity, type DueEntry,
} from '../../lib/domain';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';

type Item = { id: string; customerId: string; name: string; note: string; cents: number; month?: string };
type Group = { id: string; title: string; cents: number; items: Item[] };

const LISTS = {
  receber: { title: 'Total a receber', empty: 'Ninguém está devendo', tint: color.ink },
  recebido: { title: 'Recebido', empty: 'Nenhum pagamento ainda', tint: color.green },
  atraso: { title: 'Em atraso', empty: 'Ninguém atrasado', tint: color.red },
  repasse: { title: 'Repasse', empty: 'Ninguém repassado', tint: color.orange },
};

const Person = ({ item, tint }: { item: Item; tint: string }) => (
  <>
    <View style={{ flex: 1 }}>
      <T v="strong">{item.name}</T>
      <T v="small" c={color.muted}>{item.note}</T>
    </View>
    <T v="strong" c={tint}>{formatMoney(item.cents)}</T>
  </>
);

/** De quem é cada total do Resumo: primeiro as cidades; tocar em uma abre os clientes, cada um no seu quadro. O que já foi recebido é só para olhar. */
export default function Lista() {
  const { tipo } = useLocalSearchParams<{ tipo: string }>();
  const today = useToday();
  const [opened, setOpened] = useState<string | null>(null);
  const { open, cards, customerById, cityById } = useData();
  const list = LISTS[tipo as keyof typeof LISTS];
  if (!list) return <Header title="Lista não encontrada" back />;

  const note = ({ card }: DueEntry) => {
    const late = daysBetween(card.dueDate, today);
    if (tipo === 'repasse') return `Voltar ${formatDate(card.dueDate)}`;
    return late > 0 ? `Venceu ${formatDate(card.dueDate)}, há ${plural(late, 'dia', 'dias')}` : `Vence ${formatDate(card.dueDate)}`;
  };
  const groups: Group[] =
    tipo === 'recebido'
      ? receivedByCity(cards, customerById, cityById).map((g) => ({
          id: g.city.id, title: g.city.name, cents: g.cents,
          items: g.payments.map((p) => ({
            id: p.id, customerId: p.customer.id, name: p.customer.name, cents: p.cents,
            note: `Pagou ${formatDate(p.date)}${p.time ? ` às ${p.time}` : ''}`, month: p.date.slice(0, 7),
          })),
        }))
      : (tipo === 'repasse' ? groupMoved(open) : groupRoute(tipo === 'atraso' ? open.filter((e) => e.card.dueDate < today) : open)).map((g) => ({
          id: g.city.id, title: g.city.name, cents: g.cents,
          items: g.entries.map((e) => ({
            id: e.card.id, customerId: e.customer.id, name: e.customer.name, cents: cardLeft(e.card), note: note(e),
          })),
        }));

  /** Com pagamentos de mais de um mês, cada mês da cidade começa com o nome e o total dele. */
  const monthHead = ({ items }: Group, i: number) => {
    const month = items[i]!.month;
    if (!month || month === items[i - 1]?.month || items.every((x) => x.month === month)) return null;
    const name = MONTHS[Number(month.slice(5)) - 1]!;
    return (
      <View style={[s.row, { paddingTop: 6, paddingLeft: 30, paddingRight: 16 }]}>
        <T v="small" c={color.muted} style={{ flex: 1 }}>{`${name[0]!.toUpperCase()}${name.slice(1)} de ${month.slice(0, 4)}`}</T>
        <T v="small" c={color.muted}>{formatMoney(items.reduce((n, x) => n + (x.month === month ? x.cents : 0), 0))}</T>
      </View>
    );
  };

  // Com uma cidade só, ela já vem aberta.
  const isOpen = (id: string) => (opened ?? (groups.length === 1 ? groups[0]!.id : '')) === id;

  return (
    <View style={{ flex: 1 }}>
      <Header back title={list.title}>
        <T v="hero" c="#fff">{formatMoney(groups.reduce((n, g) => n + g.cents, 0))}</T>
      </Header>
      <Body>
        {groups.map((g) => (
          <View key={g.id} style={{ gap: 8 }}>
            <Panel style={{ paddingVertical: 10 }}>
              <Tap label={g.title} selected={isOpen(g.id)} onPress={() => setOpened(isOpen(g.id) ? '' : g.id)} style={[s.row, { minHeight: 48 }]}>
                <View style={{ flex: 1 }}>
                  <T v="heading">{g.title}</T>
                  <T v="small" c={color.muted}>
                    {tipo === 'recebido' ? plural(g.items.length, 'pagamento', 'pagamentos') : plural(g.items.length, 'cartão', 'cartões')}
                  </T>
                </View>
                <T v="heading" c={list.tint}>{formatMoney(g.cents)}</T>
                <Ionicons name={isOpen(g.id) ? 'chevron-up' : 'chevron-down'} size={20} color={color.muted} />
              </Tap>
            </Panel>
            {isOpen(g.id) && g.items.map((i, index) => (
              <Fragment key={i.id}>
                {monthHead(g, index)}
                <Panel style={{ marginLeft: 14, paddingVertical: 8 }}>
                  {tipo === 'recebido'
                    ? <View style={[s.row, { minHeight: 48 }]}><Person item={i} tint={list.tint} /></View>
                    : (
                      <Tap label={`Abrir ${i.name}`} onPress={() => router.push(`/cliente/${i.customerId}`)} style={[s.row, { minHeight: 48 }]}>
                        <Person item={i} tint={list.tint} />
                      </Tap>
                    )}
                </Panel>
              </Fragment>
            ))}
          </View>
        ))}
        {!groups.length && <Empty icon="wallet" title={list.empty} />}
      </Body>
    </View>
  );
}
