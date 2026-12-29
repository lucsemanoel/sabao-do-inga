import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Calendar } from '../../components/Calendar';
import { DueRow } from '../../components/DueRow';
import { Body, Btn, Chip, Empty, Header, IconBtn, Panel, s, T } from '../../components/ui';
import { byStreet, cardLeft, formatMoney, groupRoute, longDate, plural } from '../../lib/domain';
import { askForReminders, remindersAllowed } from '../../lib/reminders';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';
import { showToast } from '../../lib/ui-store';

function Progress({ value }: { value: number }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withTiming(value, { duration: 700 });
  }, [value, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View style={h.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[h.fill, style]} />
    </View>
  );
}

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

export default function Cobrar() {
  const today = useToday();
  const { open, cards, cities } = useData();
  // O dia escolhido vale até a meia-noite; depois a tela volta sozinha para hoje, já no mês certo.
  const [picked, setPicked] = useState<{ day: string; on: string } | null>(null);
  const [cityId, setCityId] = useState<string | null>(null);
  const [resets, setResets] = useState(0);
  const day = picked?.on === today ? picked.day : today;
  const isToday = day === today;

  const dayEntries = useMemo(() => open.filter((e) => e.card.dueDate === day), [open, day]);
  const routes = useMemo(() => groupRoute(dayEntries), [dayEntries]);
  const late = useMemo(
    () => open.filter((e) => e.card.dueDate < today).sort((a, b) => a.card.dueDate.localeCompare(b.card.dueDate)),
    [open, today],
  );
  const received = useMemo(
    () => cards.flatMap((c) => c.payments).filter((p) => p.date === today).reduce((sum, p) => sum + p.cents, 0),
    [cards, today],
  );
  const left = dayEntries.reduce((sum, e) => sum + cardLeft(e.card), 0);
  const shown = routes.some((r) => r.city.id === cityId) ? routes.filter((r) => r.city.id === cityId) : routes;

  const pickDay = (iso: string) => {
    setPicked({ day: iso, on: today });
    setCityId(null);
  };

  return (
    <View style={{ flex: 1 }}>
      <Header
        mascot
        title={isToday ? 'Cobrar hoje' : 'Cobrança do dia'}
        subtitle={longDate(day)}
        right={!isToday && (
          <IconBtn icon="today" label="Voltar para hoje" tint="#fff" bg="#ffffff22" onPress={() => { pickDay(today); setResets(resets + 1); }} />
        )}
      >
        <View>
          <T v="hero" c="#fff">{formatMoney(left)}</T>
          <T v="small" c="#C5DDF1">
            {`${plural(dayEntries.length, 'cliente', 'clientes')} para cobrar${isToday && received ? ` · ${formatMoney(received)} recebidos` : ''}`}
          </T>
        </View>
        {isToday && <Progress value={received + left ? received / (received + left) : 0} />}
      </Header>

      <Body>
        <Panel style={{ padding: 10 }}>
          <Calendar key={`${today}-${resets}`} value={day} onChange={pickDay} totals />
        </Panel>
        {!!open.length && <ReminderAsk />}
        {routes.length > 1 && (
          <View style={s.wrap}>
            <Chip title="Todas" selected={shown.length === routes.length} onPress={() => setCityId(null)} />
            {routes.map((r) => (
              <Chip
                key={r.city.id}
                title={`${r.city.name} (${r.entries.length})`}
                selected={r.city.id === cityId}
                onPress={() => setCityId(r.city.id)}
              />
            ))}
          </View>
        )}
        {shown.map((route) => (
          <View key={route.city.id} style={{ gap: 10 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <T v="heading">{route.city.name}</T>
              <T v="strong" c={color.muted}>{formatMoney(route.cents)}</T>
            </View>
            {byStreet(route.entries).map(({ street, entries }) => (
              <View key={entries[0]!.card.id} style={{ gap: 10 }}>
                <View style={[s.row, { gap: 6 }]}>
                  <Ionicons name="trail-sign-outline" size={17} color={color.blue} />
                  <T v="strong" c={color.blue} style={{ flex: 1, fontSize: 15 }}>
                    {`${street || 'Sem rua'} · ${plural(entries.length, 'casa', 'casas')}`}
                  </T>
                </View>
                {entries.map((entry) => <DueRow key={entry.card.id} entry={entry} />)}
              </View>
            ))}
          </View>
        ))}
        {!cities.length && (
          <Empty icon="cafe" title="Nenhuma cobrança ainda">Cadastre os clientes em Cidades. As cobranças do dia aparecem aqui.</Empty>
        )}
        {!!cities.length && !dayEntries.length && (
          <Empty icon={isToday && received ? 'checkmark-done-circle' : 'cafe'} title={isToday && received ? 'Tudo cobrado hoje' : 'Nenhuma cobrança neste dia'}>
            {isToday && received ? `Você recebeu ${formatMoney(received)}.` : 'Toque em outro dia no calendário para ver a rota.'}
          </Empty>
        )}
        {isToday && !!late.length && (
          <View style={{ gap: 10 }}>
            <T v="heading" c={color.red}>{`Atrasados (${late.length})`}</T>
            {late.map((entry) => <DueRow key={entry.card.id} entry={entry} showCity />)}
          </View>
        )}
      </Body>
    </View>
  );
}

const h = StyleSheet.create({
  track: { height: 10, borderRadius: 5, backgroundColor: '#ffffff26', overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: color.greenBright },
});
