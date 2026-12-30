import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { CardForm } from '../components/CardForm';
import { Header } from '../components/ui';
import { useData } from '../lib/store';

type Params = { cityId?: string; customerId?: string; cardId?: string; only?: 'customer'; cash?: '1' };

export default function Venda() {
  const { cityId, customerId, cardId, only, cash: newCash } = useLocalSearchParams<Params>();
  const { cityById, customerById, cardById } = useData();
  const cash = !!newCash || !!cardById.get(cardId ?? '')?.cash;
  const customer = customerById.get(cardById.get(cardId ?? '')?.customerId ?? customerId ?? '');
  const city = cityById.get(customer?.cityId ?? cityId ?? '');
  return (
    <View style={{ flex: 1 }}>
      <Header
        back
        title={cash ? (cardId ? 'Editar venda à vista' : 'Venda à vista') : only ? 'Editar cliente' : cardId ? 'Editar cartão' : customer ? 'Cartão novo' : 'Cliente novo'}
        subtitle={[customer?.name, city?.name].filter(Boolean).join(' · ')}
      />
      <CardForm cityId={cityId} customerId={customerId} cardId={cardId} cash={cash} onlyCustomer={only === 'customer'} />
    </View>
  );
}
