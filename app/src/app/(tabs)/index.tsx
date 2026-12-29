import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CitySheet } from '../../components/CitySheet';
import { Logo } from '../../components/Logo';
import { Body, Btn, Empty, Header, matches, Panel, s, Search, T, Tag, Tap } from '../../components/ui';
import { cardLeft, formatMoney, plural } from '../../lib/domain';
import { startDemo, useData, useToday } from '../../lib/store';
import { useSync } from '../../lib/sync';
import { color } from '../../lib/theme';

function Welcome({ onCreate }: { onCreate: () => void }) {
  return (
    <Panel>
      <Logo height={130} />
      <T c={color.muted} style={{ textAlign: 'center' }}>Crie a primeira cidade e cadastre os clientes dela.</T>
      <Btn title="Criar cidade" icon="add" onPress={onCreate} />
      <Btn title="Ver com dados de exemplo" tone="plain" onPress={startDemo} />
    </Panel>
  );
}

export default function Cidades() {
  const today = useToday();
  const { cities, customers, open, cityById } = useData();
  const connected = useSync((x) => !!x.account);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const welcome = !cities.length && !connected && !query;
  const foundCities = cities.filter((c) => matches(c.name, query));
  const foundCustomers = query.trim() ? customers.filter((c) => matches(c.name, query)).slice(0, 30) : [];

  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="Cidades" subtitle={`${plural(cities.length, 'cidade', 'cidades')} · ${plural(customers.length, 'cliente', 'clientes')}`}>
        <Search value={query} onChange={setQuery} placeholder="Procurar cidade ou cliente" />
      </Header>
      <Body gap={10}>
        {welcome && <Welcome onCreate={() => setAdding(true)} />}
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
        {!welcome && !foundCities.length && !foundCustomers.length && (
          <Empty icon="business" title={query ? 'Não achei ninguém com esse nome' : 'Nenhuma cidade ainda'}>
            {query ? 'Confira se o nome está escrito certo.' : 'Crie a primeira cidade da sua rota.'}
          </Empty>
        )}
        {!query && !welcome && <Btn title="Nova cidade" icon="add" tone={cities.length ? 'plain' : 'primary'} onPress={() => setAdding(true)} />}
      </Body>
      <CitySheet open={adding} onClose={() => setAdding(false)} />
    </View>
  );
}

const c = StyleSheet.create({
  item: { ...s.row, backgroundColor: color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13 },
});
