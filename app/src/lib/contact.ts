import { Linking } from 'react-native';
import { digits, type Card, type Customer } from './domain';
import { showToast, useUi } from './ui-store';

const open = (url: string) => Linking.openURL(url).catch(() => showToast('Não consegui abrir neste celular.'));

/** Mostra a mensagem pronta para conferir antes de abrir o WhatsApp. */
export function writeMessage(customer: Customer, card?: Card) {
  if (digits(customer.phone).length < 10) return showToast(`${customer.name} está sem telefone com DDD.`);
  useUi.setState({ message: { customerId: customer.id, cardId: card?.id } });
}

export const openWhatsapp = (customer: Customer, text: string) =>
  void open(`https://wa.me/55${digits(customer.phone)}?text=${encodeURIComponent(text)}`);

export const call = (customer: Customer) => void open(`tel:${digits(customer.phone)}`);

export const openMap = (customer: Customer, city: string) =>
  void open(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      [customer.street, customer.number, city, 'PB'].filter(Boolean).join(', '),
    )}`,
  );
