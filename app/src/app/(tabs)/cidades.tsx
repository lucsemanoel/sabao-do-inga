import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CitySheet } from '../../components/CitySheet';
import { Body, Btn, Empty, Header, matches, s, Search, T, Tag, Tap } from '../../components/ui';
import { cardLeft, formatMoney, plural } from '../../lib/domain';
import { useData, useToday } from '../../lib/store';
import { color } from '../../lib/theme';

export default function Cidades() {
  const today = useToday();
  const { cities, customers, open, cityById } = useData();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const foundCities = cities.filter((c) => matches(c.name, query));
  const foundCustomers = query.trim() ? customers.filter((c) => matches(c.name, query)).slice(0, 30) : [];

  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="Cidades" subtitle={`${plural(cities.length, 'cidade', 'cidades')} · ${plural(customers.length, 'cliente', 'clientes')}`}>
        <Search value={query} onChange={setQuery} placeholder="Procurar cidade ou cliente" />
      </Header>
      <Body gap={10}>
        {foundCities.map((city) => {
          const entries = open.filter((e) => e.city.id === city.id);
          const now = entries.filter((e) => e.card.dueDate === today).length;
          const people = customers.filter((c) => c.cityId === city.id).length;
          return (
            <Tap key={city.id} label={city.name} onPress={() => router.push(`/cidade/${city.id}`)} style={c.item}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="heading">{city.name}</T>
                <T v="small" c={color.muted}>
                  {`${plural(people, 'cliente', 'clientes')} · ${formatMoney(entries.reduce((n, e) => n + cardLeft(e.card), 0))} a receber`}
                </T>
              </View>
              {!!now && <Tag tone="orange">{`${now} hoje`}</Tag>}
              <Ionicons name="chevron-forward" size={20} color={color.muted} />
            </Tap>
          );
        })}
        {!!foundCustomers.length && <T v="heading" style={{ marginTop: 8 }}>Clientes</T>}
        {foundCustomers.map((customer) => (
          <Tap key={customer.id} label={customer.name} onPress={() => router.push(`/cliente/${customer.id}`)} style={c.item}>
            <View style={{ flex: 1 }}>
              <T v="strong">{customer.name}</T>
              <T v="small" c={color.muted}>{cityById.get(customer.cityId)?.name}</T>
            </View>
            <Ionicons name="chevron-forward" size={20} color={color.muted} />
          </Tap>
        ))}
        {!foundCities.length && !foundCustomers.length && (
          <Empty icon="business" title={query ? 'Não achei ninguém com esse nome' : 'Nenhuma cidade ainda'}>
            {query ? 'Confira se o nome está escrito certo.' : 'Crie a primeira cidade da sua rota.'}
          </Empty>
        )}
        {!query && <Btn title="Nova cidade" icon="add" tone={cities.length ? 'plain' : 'primary'} onPress={() => setAdding(true)} />}
      </Body>
      <CitySheet open={adding} onClose={() => setAdding(false)} />
    </View>
  );
}

const c = StyleSheet.create({
  item: { ...s.row, backgroundColor: color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13 },
});
