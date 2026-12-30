import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Btn, Header, Panel, s, T, Tap } from '../../components/ui';
import { cardLeft, formatMoney, groupRoute, plural, receivedByCity, type DueEntry } from '../../lib/domain';
import { askForReminders, remindersAllowed } from '../../lib/reminders';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';
import { showToast } from '../../lib/ui-store';

/** Um quadro com o total; tocar mostra de quem é. */
const Box = ({ title, cents, note, tint, list }: {
  title: string; cents: number; note: string; tint: string; list: 'receber' | 'recebido' | 'atraso' | 'repasse';
}) => (
  <Tap label={`${title}: ${formatMoney(cents)}`} onPress={() => router.push(`/lista/${list}`)} style={v.box}>
    <T c={color.muted}>{title}</T>
    <T v="heading" c={tint} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(cents)}</T>
    <T v="small" c={color.muted}>{note}</T>
  </Tap>
);

const cards = (n: number) => plural(n, 'cartão', 'cartões');
const left = (list: DueEntry[]) => list.reduce((n, e) => n + cardLeft(e.card), 0);

/** Aparece só enquanto os avisos estão desligados no celular. */
function ReminderAsk() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    void remindersAllowed().then((ok) => setShow(!ok));
  }, []);
  if (!show) return null;
  return (
    <Panel style={{ backgroundColor: color.blueSoft }}>
      <View style={s.row}>
        <Ionicons name="notifications" size={26} color={color.blue} />
        <T style={{ flex: 1 }}>Receba um aviso de manhã nos dias de cobrança, mesmo sem internet.</T>
      </View>
      <Btn
        compact
        title="Ligar avisos"
        onPress={async () => {
          const ok = await askForReminders();
          setShow(!ok);
          showToast(ok ? 'Avisos ligados.' : 'O celular bloqueou. Libere as notificações do app nas configurações dele.');
        }}
      />
    </Panel>
  );
}

export default function Resumo() {
  const today = useToday();
  const data = useData();
  const { open } = data;
  const routes = groupRoute(open).sort((a, b) => b.cents - a.cents);
  const late = open.filter((e) => e.card.dueDate < today);
  const moved = open.filter((e) => e.card.moves.length);
  const received = receivedByCity(data.cards, data.customerById, data.cityById);
  const payments = received.reduce((n, g) => n + g.payments.length, 0);

  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="Resumo" />
      <Body>
        <View style={v.boxes}>
          <Box list="receber" title="Total a receber" cents={left(open)} note={cards(open.length)} tint={color.blue} />
          <Box
            list="recebido" title="Recebido" cents={received.reduce((n, g) => n + g.cents, 0)}
            note={plural(payments, 'pagamento', 'pagamentos')} tint={color.green}
          />
          <Box list="atraso" title="Em atraso" cents={left(late)} note={cards(late.length)} tint={color.red} />
          <Box list="repasse" title="Repasse" cents={left(moved)} note={cards(moved.length)} tint={color.orange} />
        </View>
        <Btn title="O que eu vendi" icon="bar-chart-outline" tone="plain" onPress={() => router.push('/vendidos')} />
        {!!open.length && <ReminderAsk />}
        {!!routes.length && (
          <Panel style={{ gap: 4 }}>
            <T v="heading">A receber por cidade</T>
            {routes.map((r) => (
              <Tap key={r.city.id} label={r.city.name} onPress={() => router.push(`/cidade/${r.city.id}`)} style={v.city}>
                <View style={[s.row, { justifyContent: 'space-between' }]}>
                  <T v="strong" style={{ flex: 1 }}>{r.city.name}</T>
                  <T v="strong">{formatMoney(r.cents)}</T>
                </View>
                <View style={v.track}>
                  <View style={[v.bar, { width: `${(r.cents / routes[0]!.cents) * 100}%` }]} />
                </View>
              </Tap>
            ))}
          </Panel>
        )}
        <Btn title="Hora e toque do aviso" icon="notifications-outline" tone="plain" onPress={() => router.push('/avisos')} />
        <Btn title="Cópia dos dados" icon="save-outline" tone="plain" onPress={() => router.push('/ajustes')} />
      </Body>
    </View>
  );
}

const v = StyleSheet.create({
  boxes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  box: { flexGrow: 1, flexBasis: '45%', backgroundColor: color.surface, borderRadius: 18, padding: 14, gap: 2 },
  city: { minHeight: 52, justifyContent: 'center', gap: 6 },
  track: { height: 8, borderRadius: 4, backgroundColor: color.blueSoft, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: color.blue },
});
