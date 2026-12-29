import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { CardForm } from '../components/CardForm';
import { Header } from '../components/ui';
import { useData } from '../lib/store';

type Params = { cityId?: string; customerId?: string; cardId?: string; only?: 'customer' };

export default function Venda() {
  const { cityId, customerId, cardId, only } = useLocalSearchParams<Params>();
  const { cityById, customerById, cardById } = useData();
  const customer = customerById.get(cardById.get(cardId ?? '')?.customerId ?? customerId ?? '');
  const city = cityById.get(customer?.cityId ?? cityId ?? '');
  return (
    <View style={{ flex: 1 }}>
      <Header
        back
        title={only ? 'Editar cliente' : cardId ? 'Editar cartão' : customer ? 'Cartão novo' : 'Cliente novo'}
        subtitle={[customer?.name, city?.name].filter(Boolean).join(' · ')}
      />
      <CardForm cityId={cityId} customerId={customerId} cardId={cardId} onlyCustomer={only === 'customer'} />
    </View>
  );
}
