import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CitySheet } from '../../components/CitySheet';
import { Body, Btn, Empty, goBack, Header, IconBtn, matches, s, Search, T, Tap } from '../../components/ui';
import { cardLeft, formatDate, formatMoney, plural } from '../../lib/domain';
import { useData, useToday, write } from '../../lib/store';
import { color } from '../../lib/theme';
import { askConfirm } from '../../lib/ui-store';

export default function Cidade() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { cityById, customers, open } = useData();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const city = cityById.get(id);
  if (!city) return <Header title="Cidade não encontrada" back />;

  const people = customers.filter((c) => c.cityId === id);
  const shown = people.filter((c) => matches(c.name, query));

  return (
    <View style={{ flex: 1 }}>
      <Header
        back
        title={city.name}
        subtitle={plural(people.length, 'cliente', 'clientes')}
        right={<IconBtn icon="pencil" label="Editar cidade" tint="#fff" bg="#ffffff22" onPress={() => setEditing(true)} />}
      />
      <Body gap={10}>
        <Btn title="Cadastrar cliente" icon="person-add" onPress={() => router.push({ pathname: '/venda', params: { cityId: id } })} />
        {!!people.length && <Search value={query} onChange={setQuery} placeholder="Procurar cliente pelo nome" />}
        {shown.map((customer) => {
          const mine = open.filter((e) => e.customer.id === customer.id).sort((a, b) => a.card.dueDate.localeCompare(b.card.dueDate));
          return (
            <Tap key={customer.id} label={customer.name} onPress={() => router.push(`/cliente/${customer.id}`)} style={c.item}>
              <View style={{ flex: 1 }}>
                <T v="strong" style={{ fontSize: 17 }}>{customer.name}</T>
                {/* As datas de cada cartão em aberto, para não precisar abrir o cliente. */}
                {mine.map(({ card }, i) => (
                  <View key={card.id} style={i > 0 && c.other}>
                    <T v="small" c={color.muted}>{`Compra ${formatDate(card.purchaseDate)}`}</T>
                    <T v="small" c={card.dueDate < today ? color.red : color.muted}>
                      {`${card.dueDate < today ? 'Venceu' : 'Vencimento'} ${formatDate(card.dueDate)}`}
                    </T>
                  </View>
                ))}
                {!mine.length && <T v="small" c={color.muted}>Nada a receber</T>}
              </View>
              {!!mine.length && <T v="heading">{formatMoney(mine.reduce((n, e) => n + cardLeft(e.card), 0))}</T>}
              <Ionicons name="chevron-forward" size={20} color={color.muted} />
            </Tap>
          );
        })}
        {!people.length && (
          <>
            <Empty icon="people" title="Nenhum cliente aqui ainda">Cadastre o primeiro cliente desta cidade.</Empty>
            <Btn
              title="Excluir cidade" tone="plain"
              onPress={() => askConfirm({
                title: `Excluir ${city.name}?`, message: 'A cidade sai da sua lista.', action: 'Excluir cidade', danger: true,
                onConfirm: () => { goBack(); write({ kind: 'city', data: city, deleted: true }); },
              })}
            />
          </>
        )}
        {!!people.length && !shown.length && <Empty icon="search" title="Não achei ninguém com esse nome" />}
      </Body>
      <CitySheet open={editing} onClose={() => setEditing(false)} city={city} />
    </View>
  );
}

const c = StyleSheet.create({
  item: { ...s.row, backgroundColor: color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13 },
  other: { marginTop: 5, paddingTop: 5, borderTopWidth: 1, borderTopColor: color.line },
});
