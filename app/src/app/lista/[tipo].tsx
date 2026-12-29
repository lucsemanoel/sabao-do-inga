import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Body, Empty, Header, Panel, s, T, Tap } from '../../components/ui';
import {
  cardLeft, daysBetween, formatDate, formatMoney, groupMoved, groupRoute, MONTHS, plural, receivedByMonth, type DueEntry,
} from '../../lib/domain';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';

type Item = { id: string; customerId: string; name: string; note: string; cents: number };
type Group = { id: string; title: string; cents: number; items: Item[] };

const LISTS = {
  receber: { title: 'Total a receber', empty: 'Ninguém está devendo', tint: color.ink },
  recebido: { title: 'Recebido', empty: 'Nenhum pagamento ainda', tint: color.green },
  atraso: { title: 'Em atraso', empty: 'Ninguém atrasado', tint: color.red },
  repasse: { title: 'Repasse', empty: 'Ninguém repassado', tint: color.orange },
};

/** De quem é cada total do Resumo: primeiro as cidades; tocar em uma abre os clientes. Os recebidos vêm por mês. */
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
      ? receivedByMonth(cards, customerById, cityById).map((m) => ({
          id: m.month, title: `${MONTHS[Number(m.month.slice(5)) - 1]} de ${m.month.slice(0, 4)}`, cents: m.cents,
          items: m.payments.map((p) => ({
            id: p.id, customerId: p.customer.id, name: p.customer.name, cents: p.cents, note: `${p.city.name} · pagou ${formatDate(p.date)}`,
          })),
        }))
      : (tipo === 'repasse' ? groupMoved(open) : groupRoute(tipo === 'atraso' ? open.filter((e) => e.card.dueDate < today) : open)).map((g) => ({
          id: g.city.id, title: g.city.name, cents: g.cents,
          items: g.entries.map((e) => ({
            id: e.card.id, customerId: e.customer.id, name: e.customer.name, cents: cardLeft(e.card), note: note(e),
          })),
        }));

  // Com uma cidade só, ela já vem aberta.
  const isOpen = (id: string) => (opened ?? (groups.length === 1 ? groups[0]!.id : '')) === id;

  return (
    <View style={{ flex: 1 }}>
      <Header back title={list.title}>
        <T v="hero" c="#fff">{formatMoney(groups.reduce((n, g) => n + g.cents, 0))}</T>
      </Header>
      <Body>
        {groups.map((g) => (
          <Panel key={g.id} style={{ gap: 0, paddingVertical: 10 }}>
            <Tap label={g.title} selected={isOpen(g.id)} onPress={() => setOpened(isOpen(g.id) ? '' : g.id)} style={[s.row, { minHeight: 48 }]}>
              <View style={{ flex: 1 }}>
                <T v="heading">{g.title[0]!.toUpperCase() + g.title.slice(1)}</T>
                <T v="small" c={color.muted}>
                  {tipo === 'recebido' ? plural(g.items.length, 'pagamento', 'pagamentos') : plural(g.items.length, 'cartão', 'cartões')}
                </T>
              </View>
              <T v="heading" c={list.tint}>{formatMoney(g.cents)}</T>
              <Ionicons name={isOpen(g.id) ? 'chevron-up' : 'chevron-down'} size={20} color={color.muted} />
            </Tap>
            {isOpen(g.id) && g.items.map((i) => (
              <Tap
                key={i.id} label={`Abrir ${i.name}`} onPress={() => router.push(`/cliente/${i.customerId}`)}
                style={[s.row, { minHeight: 58, paddingVertical: 6 }]}
              >
                <View style={{ flex: 1 }}>
                  <T v="strong">{i.name}</T>
                  <T v="small" c={color.muted}>{i.note}</T>
                </View>
                <T v="strong" c={list.tint}>{formatMoney(i.cents)}</T>
              </Tap>
            ))}
          </Panel>
        ))}
        {!groups.length && <Empty icon="wallet" title={list.empty} />}
      </Body>
    </View>
  );
}
