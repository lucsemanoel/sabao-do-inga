import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Chip, Empty, Header, IconBtn, Panel, s, T } from '../components/ui';
import { addDays, formatDate, formatMoney, longDate, MONTHS, normalize, periodRange, plural, salesDay, soldBetween, toDate, type Period } from '../lib/domain';
import { useData, useToday } from '../lib/store';
import { color } from '../lib/theme';

const PERIODS: [Period, string][] = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']];
type Kind = 'tudo' | 'fiado' | 'avista';
const KINDS: [Kind, string][] = [['tudo', 'Tudo'], ['fiado', 'Fiado'], ['avista', 'À vista']];
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** Quanto saiu de cada produto e de cada tipo no dia, na semana ou no mês: tudo junto, só fiado ou só à vista. */
export default function Vendidos() {
  const today = useToday();
  const { sales, cards, cash, products } = useData();
  const [period, setPeriod] = useState<Period>('mes');
  const [kind, setKind] = useState<Kind>('tudo');
  const start = salesDay(sales, today);
  const [day, setDay] = useState(start);
  const { from, to } = periodRange(period, day);
  const credit = soldBetween(cards, products, from, to);
  const paid = soldBetween(cash, products, from, to);
  const sold = { tudo: soldBetween(sales, products, from, to), fiado: credit, avista: paid }[kind];
  // Dá para avançar até o último cartão, mesmo que a data dele ainda não tenha chegado.
  const last = sales.reduce((max, c) => (c.purchaseDate > max ? c.purchaseDate : max), today);
  const qtyIn = (list: typeof sold, name: string) => list.items.find((i) => normalize(i.name) === normalize(name))?.qty ?? 0;
  const count = [
    kind !== 'avista' && plural(credit.cards, 'cartão', 'cartões'),
    (kind === 'avista' || (kind === 'tudo' && paid.cards > 0)) && plural(paid.cards, 'venda à vista', 'vendas à vista'),
  ].filter(Boolean).join(' · ');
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
          <T v="small" c="#C5DDF1">{count}</T>
        </View>
      </Header>
      <Body>
        <View style={s.row}>
          {PERIODS.map(([id, title]) => (
            <Chip key={id} title={title} selected={id === period} onPress={() => { setPeriod(id); setDay(start); }} />
          ))}
        </View>
        <View style={s.row}>
          <IconBtn icon="chevron-back" label="Anterior" onPress={() => setDay(addDays(from, -1))} />
          <T v="strong" style={{ flex: 1, textAlign: 'center' }}>{label}</T>
          {to < last
            ? <IconBtn icon="chevron-forward" label="Próximo" onPress={() => setDay(addDays(to, 1))} />
            : <View style={{ width: 46 }} />}
        </View>
        <Panel style={{ gap: 0, paddingVertical: 8 }}>
          {([['Fiado', credit.cents], ['À vista', paid.cents], ['Total', credit.cents + paid.cents]] as const).map(([title, cents], i) => (
            <View key={title} style={[s.row, v.sum, i > 0 && v.line]}>
              <T v={i === 2 ? 'heading' : 'body'} style={{ flex: 1 }}>{title}</T>
              <T v={i === 2 ? 'heading' : 'strong'}>{formatMoney(cents)}</T>
            </View>
          ))}
        </Panel>
        <View style={s.row}>
          {KINDS.map(([id, title]) => <Chip key={id} title={title} selected={id === kind} onPress={() => setKind(id)} />)}
        </View>
        {sold.items.map((item) => (
          <Panel key={item.name} style={{ gap: 4 }}>
            <View style={s.row}>
              <T v="heading" c={color.blue} style={v.qty}>{item.qty}</T>
              <T v="heading" style={{ flex: 1 }}>{item.name}</T>
              <T v="strong">{formatMoney(item.cents)}</T>
            </View>
            {kind === 'tudo' && qtyIn(paid, item.name) > 0 && (
              <T v="small" c={color.muted} style={{ paddingLeft: 46 }}>
                {`${qtyIn(credit, item.name)} fiado · ${qtyIn(paid, item.name)} à vista`}
              </T>
            )}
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
  sum: { minHeight: 40 },
  line: { borderTopWidth: 1, borderTopColor: color.line },
  detail: { minHeight: 36, borderTopWidth: 1, borderTopColor: color.line },
});
