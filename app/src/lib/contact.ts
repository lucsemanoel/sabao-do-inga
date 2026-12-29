import { Linking } from 'react-native';
import { cardLeft, daysBetween, digits, formatDate, formatMoney, type Card, type Customer } from './domain';
import { showToast } from './ui-store';

const open = (url: string) => Linking.openURL(url).catch(() => showToast('Não consegui abrir neste celular.'));

export function whatsapp(customer: Customer, today: string, card?: Card) {
  const phone = digits(customer.phone);
  if (phone.length < 10) return showToast(`${customer.name} está sem telefone com DDD.`);
  let text = `Olá, ${customer.name.split(' ')[0]}! Aqui é do Sabão do Ingá.`;
  if (card) {
    const days = daysBetween(today, card.dueDate);
    const when = days === 0 ? 'vence hoje' : `${days < 0 ? 'venceu' : 'vence'} em ${formatDate(card.dueDate)}`;
    text += ` Passando para lembrar do seu cartão de ${formatMoney(cardLeft(card))}, que ${when}.`;
  }
  void open(`https://wa.me/55${phone}?text=${encodeURIComponent(text)}`);
}

export const call = (customer: Customer) => void open(`tel:${digits(customer.phone)}`);

export const openMap = (customer: Customer, city: string) =>
  void open(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      [customer.street, customer.number, city, 'PB'].filter(Boolean).join(', '),
    )}`,
  );
