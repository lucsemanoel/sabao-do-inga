import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addDays, cardLeft, changePayment, chargeMessage, formatDate, formatMoney, longDate, plural, postpone, receive, timeNow, type Card, type Customer, type DueEntry,
} from '../lib/domain';
import { openWhatsapp } from '../lib/contact';
import { newId, useData, useToday, write } from '../lib/store';
import { color } from '../lib/theme';
import { buzz, showToast, useUi } from '../lib/ui-store';
import { Calendar } from './Calendar';
import { Btn, Chip, Field, MoneyField, s, Sheet, T, Tap } from './ui';

const useEntry = (cardId: string | null) => useData().open.find((e) => e.card.id === cardId);

/** Dias bons para voltar: prazos comuns e o próximo dia em que você já vai a essa cidade. */
function DayChips({ entry, value, onChange }: { entry: DueEntry; value: string; onChange: (iso: string) => void }) {
  const today = useToday();
  const { open } = useData();
  const next = open
    .filter((e) => e.city.id === entry.city.id && e.card.id !== entry.card.id && e.card.dueDate > today)
    .map((e) => e.card.dueDate)
    .sort()[0];
  const count = open.filter((e) => e.city.id === entry.city.id && e.card.dueDate === next).length;
  return (
    <View style={{ gap: 10 }}>
      <View style={s.wrap}>
        {[1, 5, 7, 15, 30].map((n) => (
          <Chip
            key={n}
            title={n === 1 ? 'Amanhã' : `${n} dias`}
            selected={value === addDays(today, n)}
            onPress={() => onChange(addDays(today, n))}
          />
        ))}
      </View>
      {next && (
        <Chip
          title={`Junto com ${entry.city.name}: ${formatDate(next)} (${plural(count, 'cobrança', 'cobranças')})`}
          selected={value === next}
          onPress={() => onChange(next)}
        />
      )}
    </View>
  );
}

function Receive({ entry, onClose }: { entry: DueEntry; onClose: () => void }) {
  const today = useToday();
  const { card, customer } = entry;
  const left = cardLeft(card);
  const [partial, setPartial] = useState(false);
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(card.dueDate > today ? card.dueDate : addDays(today, 7));
  const amount = partial ? Math.min(cents, left) : left;
  const rest = left - amount;

  const confirm = () => {
    let next = receive(card, amount, today, newId(), timeNow());
    if (rest > 0) next = postpone(next, date, today);
    write({ kind: 'card', data: next });
    buzz.success();
    showToast(`Recebido ${formatMoney(amount)} de ${customer.name}`, () => write({ kind: 'card', data: card }));
    onClose();
  };

  return (
    <>
      <View>
        <T c={color.muted}>Falta pagar</T>
        <T v="hero" c={color.green}>{formatMoney(left)}</T>
      </View>
      <View style={s.row}>
        <Chip title="Pagou tudo" selected={!partial} onPress={() => setPartial(false)} />
        <Chip title="Pagou uma parte" selected={partial} onPress={() => setPartial(true)} />
      </View>
      {partial && (
        <>
          <MoneyField label="Quanto pagou" cents={cents} onChange={setCents} autoFocus />
          {amount > 0 && rest > 0 && (
            <>
              <T v="strong">{`Cobrar os ${formatMoney(rest)} que faltam em ${formatDate(date)}`}</T>
              <DayChips entry={entry} value={date} onChange={setDate} />
            </>
          )}
        </>
      )}
      <Btn title={`Recebi ${formatMoney(amount)}`} icon="checkmark-circle" tone="success" disabled={!amount} onPress={confirm} />
    </>
  );
}

/** Conserta um pagamento salvo com o valor errado. */
function FixPayment({ card, paymentId, name, onClose }: { card: Card; paymentId: string; name: string; onClose: () => void }) {
  const [cents, setCents] = useState(0);
  const paid = card.payments.find((p) => p.id === paymentId);
  if (!paid) return null;
  const fixed = changePayment(card, paymentId, cents);
  const amount = fixed.payments.find((p) => p.id === paymentId)?.cents ?? 0;
  const save = (next: Card, message: string) => {
    write({ kind: 'card', data: next });
    buzz.success();
    showToast(message, () => write({ kind: 'card', data: card }));
    onClose();
  };
  return (
    <>
      <T c={color.muted}>{`${name} · pagou ${formatMoney(paid.cents)} em ${formatDate(paid.date)}`}</T>
      <MoneyField label="Valor certo" cents={cents} onChange={setCents} autoFocus />
      {amount > 0 && <T v="strong">{cardLeft(fixed) ? `Vai faltar ${formatMoney(cardLeft(fixed))}` : 'O cartão fica pago'}</T>}
      <Btn
        title={amount ? `Salvar ${formatMoney(amount)}` : 'Salvar'} icon="checkmark-circle" tone="success" disabled={!amount}
        onPress={() => save(fixed, `Pagamento corrigido para ${formatMoney(amount)}`)}
      />
      <Btn
        title="Apagar este pagamento" icon="trash-outline" tone="plain"
        onPress={() => save(changePayment(card, paymentId, 0), `Pagamento de ${formatMoney(paid.cents)} apagado`)}
      />
    </>
  );
}

function Postpone({ entry, onClose }: { entry: DueEntry; onClose: () => void }) {
  const today = useToday();
  const { card, customer } = entry;
  const [date, setDate] = useState(addDays(today, 7));
  const [calendar, setCalendar] = useState(false);
  const confirm = () => {
    write({ kind: 'card', data: postpone(card, date, today) });
    buzz.success();
    showToast(`${customer.name} foi para Repasse: voltar em ${formatDate(date)}`, () => write({ kind: 'card', data: card }));
    onClose();
  };
  return (
    <>
      <T c={color.muted}>{`Que dia voltar para receber ${formatMoney(cardLeft(card))}? Você recebe o aviso nesse dia.`}</T>
      <DayChips entry={entry} value={date} onChange={setDate} />
      {calendar
        ? <Calendar value={date} min={today} onChange={(iso) => { setDate(iso); setCalendar(false); }} />
        : <Btn title="Escolher no calendário" icon="calendar-outline" tone="plain" onPress={() => setCalendar(true)} />}
      <Btn title={`Voltar ${longDate(date)}`} icon="checkmark-circle" onPress={confirm} />
    </>
  );
}

function Message({ customer, city, card, onClose }: { customer: Customer; city: string; card?: Card; onClose: () => void }) {
  const today = useToday();
  const [text, setText] = useState(() => chargeMessage(customer, city, today, card));
  return (
    <>
      <T c={color.muted}>{customer.phone}</T>
      <Field
        label="Mude o texto se quiser" value={text} onChangeText={setText} multiline textAlignVertical="top"
        inputStyle={{ minHeight: 150, paddingVertical: 12, lineHeight: 24 }}
      />
      <Btn
        title="Abrir no WhatsApp" icon="logo-whatsapp" tone="success" disabled={!text.trim()}
        onPress={() => { onClose(); openWhatsapp(customer, text.trim()); }}
      />
    </>
  );
}

function ToastHost() {
  const toast = useUi((u) => u.toast);
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => useUi.setState({ toast: null }), toast.undo ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown}
      exiting={FadeOutDown}
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute', left: 16, right: 16, bottom: bottom + 84, maxWidth: 560, marginHorizontal: 'auto',
        backgroundColor: color.ink, borderRadius: 16, paddingLeft: 16, flexDirection: 'row', alignItems: 'center',
      }}
    >
      <T c="#fff" style={{ flex: 1, paddingVertical: 14 }}>{toast.message}</T>
      {toast.undo && (
        <Tap
          label="Desfazer"
          onPress={() => { toast.undo!(); useUi.setState({ toast: null }); }}
          style={{ padding: 14 }}
        >
          <T v="strong" c={color.greenBright}>Desfazer</T>
        </Tap>
      )}
    </Animated.View>
  );
}

/** Fica no topo do app: qualquer tela abre estes painéis. */
export function ActionSheets() {
  const { receiveCard, postponeCard, payment, message, confirm } = useUi();
  const { customerById, cityById, cardById } = useData();
  const recipient = customerById.get(message?.customerId ?? '');
  const closeMessage = () => useUi.setState({ message: null });
  const receiving = useEntry(receiveCard);
  const postponing = useEntry(postponeCard);
  const close = () => useUi.setState({ receiveCard: null, postponeCard: null });
  const closePayment = () => useUi.setState({ payment: null });
  const paidCard = cardById.get(payment?.cardId ?? '');
  const closeConfirm = () => useUi.setState({ confirm: null });
  return (
    <>
      <ToastHost />
      <Sheet open={!!receiving} onClose={close} title={receiving?.customer.name ?? ''}>
        {receiving && <Receive entry={receiving} onClose={close} />}
      </Sheet>
      <Sheet open={!!postponing} onClose={close} title={`Repassar ${postponing?.customer.name ?? ''}`}>
        {postponing && <Postpone entry={postponing} onClose={close} />}
      </Sheet>
      <Sheet open={!!payment && !!paidCard} onClose={closePayment} title="Corrigir pagamento">
        {payment && paidCard && (
          <FixPayment
            card={paidCard} paymentId={payment.paymentId} name={customerById.get(paidCard.customerId)?.name ?? ''} onClose={closePayment}
          />
        )}
      </Sheet>
      <Sheet open={!!recipient} onClose={closeMessage} title={`Mensagem para ${recipient?.name ?? ''}`}>
        {recipient && (
          <Message
            customer={recipient} city={cityById.get(recipient.cityId)?.name ?? ''}
            card={cardById.get(message?.cardId ?? '')} onClose={closeMessage}
          />
        )}
      </Sheet>
      <Sheet open={!!confirm} onClose={closeConfirm} title={confirm?.title ?? ''}>
        <T c={color.muted}>{confirm?.message}</T>
        <Btn
          title={confirm?.action ?? ''}
          tone={confirm?.danger ? 'danger' : 'primary'}
          onPress={() => { closeConfirm(); confirm?.onConfirm(); }}
        />
        {confirm?.other && (
          <Btn title={confirm.other.action} tone="danger" onPress={() => { closeConfirm(); confirm.other!.onPress(); }} />
        )}
        <Btn title="Voltar" tone="plain" onPress={closeConfirm} />
      </Sheet>
    </>
  );
}
