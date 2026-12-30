import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Chip, Empty, Header, IconBtn, Panel, s, T } from '../components/ui';
import { addDays, formatDate, formatMoney, longDate, MONTHS, periodRange, plural, soldBetween, toDate, type Period } from '../lib/domain';
import { useData, useToday } from '../lib/store';
import { color } from '../lib/theme';

const PERIODS: [Period, string][] = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']];
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** Quanto saiu de cada produto e de cada tipo no dia, na semana ou no mês. */
export default function Vendidos() {
  const today = useToday();
  const { cards, products } = useData();
  const [period, setPeriod] = useState<Period>('mes');
  const [day, setDay] = useState(today);
  const { from, to } = periodRange(period, day);
  const sold = soldBetween(cards, products, from, to);
  const label = {
    dia: day === today ? 'Hoje' : capital(longDate(day)),
    semana: `${formatDate(from).slice(0, 5)} a ${formatDate(to)}`,
    mes: `${capital(MONTHS[toDate(from).getMonth()]!)} de ${from.slice(0, 4)}`,
  }[period];

  return (
    <View style={{ flex: 1 }}>
      <Header back title="O que eu vendi">
        <View>
          <T v="hero" c="#fff">{formatMoney(sold.cents)}</T>
          <T v="small" c="#C5DDF1">{plural(sold.cards, 'cartão', 'cartões')}</T>
        </View>
      </Header>
      <Body>
        <View style={s.row}>
          {PERIODS.map(([id, title]) => (
            <Chip key={id} title={title} selected={id === period} onPress={() => { setPeriod(id); setDay(today); }} />
          ))}
        </View>
        <View style={s.row}>
          <IconBtn icon="chevron-back" label="Anterior" onPress={() => setDay(addDays(from, -1))} />
          <T v="strong" style={{ flex: 1, textAlign: 'center' }}>{label}</T>
          {to < today
            ? <IconBtn icon="chevron-forward" label="Próximo" onPress={() => setDay(addDays(to, 1))} />
            : <View style={{ width: 46 }} />}
        </View>
        {sold.items.map((item) => (
          <Panel key={item.name} style={{ gap: 4 }}>
            <View style={s.row}>
              <T v="heading" c={color.blue} style={v.qty}>{item.qty}</T>
              <T v="heading" style={{ flex: 1 }}>{item.name}</T>
              <T v="strong">{formatMoney(item.cents)}</T>
            </View>
            {item.details.some((d) => d.detail) && item.details.map((d) => (
              <View key={d.detail} style={[s.row, v.detail]}>
                <T v="strong" c={color.blue} style={v.qty}>{d.qty}</T>
                <T style={{ flex: 1 }} c={d.detail ? color.ink : color.muted}>{d.detail || 'Sem tipo escrito'}</T>
              </View>
            ))}
          </Panel>
        ))}
        {!sold.items.length && <Empty icon="bar-chart" title="Nenhuma venda aqui" />}
      </Body>
    </View>
  );
}

const v = StyleSheet.create({
  qty: { minWidth: 36 },
  detail: { minHeight: 36, borderTopWidth: 1, borderTopColor: color.line },
});
