import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Btn, Empty, Header, s, T, Tap } from '../../components/ui';
import { cardTotal, formatDate, formatMoney, lineLabel, MONTHS, plural } from '../../lib/domain';
import { useData } from '../../lib/store';
import { color } from '../../lib/theme';

/** O que foi vendido e pago na hora, separado do fiado. */
export default function AVista() {
  const { cash } = useData();
  /** Cada mês começa com o nome e o total dele. */
  const monthHead = (i: number) => {
    const month = cash[i]!.purchaseDate.slice(0, 7);
    if (month === cash[i - 1]?.purchaseDate.slice(0, 7)) return null;
    const name = MONTHS[Number(month.slice(5)) - 1]!;
    return (
      <View style={[s.row, { paddingTop: 6 }]}>
        <T v="heading" style={{ flex: 1 }}>{`${name[0]!.toUpperCase()}${name.slice(1)} de ${month.slice(0, 4)}`}</T>
        <T v="heading" c={color.green}>
          {formatMoney(cash.reduce((n, x) => n + (x.purchaseDate.startsWith(month) ? cardTotal(x) : 0), 0))}
        </T>
      </View>
    );
  };
  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="À vista" subtitle={plural(cash.length, 'venda', 'vendas')} />
      <Body gap={10}>
        <Btn title="Nova venda à vista" icon="add" onPress={() => router.push({ pathname: '/venda', params: { cash: '1' } })} />
        {cash.map((sale, i) => (
          <Fragment key={sale.id}>
            {monthHead(i)}
            <Tap
              label={`Venda à vista de ${formatMoney(cardTotal(sale))}`} style={c.item}
              onPress={() => router.push({ pathname: '/venda', params: { cardId: sale.id } })}
            >
              <View style={{ flex: 1 }}>
                <T v="small" c={color.muted}>{formatDate(sale.purchaseDate)}</T>
                {sale.lines.map((l) => <T key={l.id}>{`${l.qty} ${lineLabel(l)}`}</T>)}
              </View>
              <T v="heading">{formatMoney(cardTotal(sale))}</T>
              <Ionicons name="chevron-forward" size={20} color={color.muted} />
            </Tap>
          </Fragment>
        ))}
        {!cash.length && <Empty icon="cash" title="Nenhuma venda à vista ainda" />}
      </Body>
    </View>
  );
}

const c = StyleSheet.create({
  item: { ...s.row, backgroundColor: color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13 },
});
