import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeIn, FadeOutRight, LinearTransition } from 'react-native-reanimated';
import { writeMessage } from '../lib/contact';
import { cardLeft, cardPaid, cardTotal, daysBetween, formatDate, formatMoney, plural, weekday, type DueEntry } from '../lib/domain';
import { useToday } from '../lib/store';
import { color } from '../lib/theme';
import { openPostpone, openReceive } from '../lib/ui-store';
import { Btn, IconBtn, s, T, Tag } from './ui';

const Hint = ({ text, icon, bg, right }: { text: string; icon: 'checkmark-circle' | 'calendar'; bg: string; right?: boolean }) => (
  <View style={[r.hint, { backgroundColor: bg, alignItems: right ? 'flex-end' : 'flex-start' }]}>
    <Ionicons name={icon} size={26} color="#fff" />
    <T v="strong" c="#fff">{text}</T>
  </View>
);

/** Uma cobrança. Arrastar para a direita recebe; para a esquerda repassa. */
export function DueRow({ entry, showCity, showMove }: { entry: DueEntry; showCity?: boolean; showMove?: boolean }) {
  const today = useToday();
  const swipe = useRef<SwipeableMethods>(null);
  const { card, customer, city } = entry;
  const late = daysBetween(card.dueDate, today);
  const paid = cardPaid(card);
  const moved = card.moves.at(-1);
  const hasTags = late > 0 || (!!moved && !showMove) || paid > 0 || !!customer.bolsaFinal;
  const address = [customer.street, customer.number].filter(Boolean).join(', ');

  return (
    <Animated.View layout={LinearTransition} entering={FadeIn} exiting={FadeOutRight}>
      <Swipeable
        ref={swipe}
        friction={1.6}
        overshootFriction={8}
        dragOffsetFromLeft={24}
        dragOffsetFromRight={-24}
        containerStyle={{ borderRadius: 18 }}
        renderLeftActions={() => <Hint text="Recebi" icon="checkmark-circle" bg={color.green} />}
        renderRightActions={() => <Hint text="Repassar" icon="calendar" bg={color.orange} right />}
        onSwipeableOpen={(direction) => {
          swipe.current?.close();
          (direction === 'right' ? openReceive : openPostpone)(card.id);
        }}
      >
        <View style={[r.card, moved && r.moved]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${customer.name}`}
            onPress={() => router.push(`/cliente/${customer.id}`)}
            style={{ flexDirection: 'row', gap: 12 }}
          >
            <View style={{ flex: 1 }}>
              <T v="heading">{customer.name}</T>
              <T v="small" c={color.muted}>
                {[address, showCity && city.name].filter(Boolean).join(' · ') || 'Sem endereço'}
              </T>
            </View>
            <T v="heading" c={late > 0 ? color.red : color.ink}>{formatMoney(cardLeft(card))}</T>
          </Pressable>
          {showMove && moved && (
            <View>
              <T c={color.muted}>{`Era para ${weekday(card.moves[0]!.from)}, ${formatDate(card.moves[0]!.from)}`}</T>
              <T v="strong" c={late > 0 ? color.red : color.orange}>{`Voltar ${weekday(card.dueDate)}, ${formatDate(card.dueDate)}`}</T>
              {card.moves.length > 1 && <T v="small" c={color.muted}>{`Já foi repassado ${card.moves.length} vezes`}</T>}
            </View>
          )}
          {hasTags && <View style={s.wrap}>
            {late > 0 && <Tag tone="red">{`Atrasado ${plural(late, 'dia', 'dias')}`}</Tag>}
            {moved && !showMove && <Tag tone="orange">{`Repassado do dia ${formatDate(moved.from)}`}</Tag>}
            {paid > 0 && <Tag tone="green">{`Pagou ${formatMoney(paid)} de ${formatMoney(cardTotal(card))}`}</Tag>}
            {!!customer.bolsaFinal && <Tag>{`Bolsa Família final ${customer.bolsaFinal}`}</Tag>}
          </View>}
          <View style={s.row}>
            <Btn compact tone="success" title="Recebi" icon="checkmark" style={{ flex: 1 }} onPress={() => openReceive(card.id)} />
            <Btn compact tone="warn" title="Repassar" style={{ flex: 1 }} onPress={() => openPostpone(card.id)} />
            <IconBtn icon="logo-whatsapp" label={`WhatsApp de ${customer.name}`} tint={color.green} bg={color.greenSoft}
              onPress={() => writeMessage(customer, card)} />
          </View>
        </View>
      </Swipeable>
    </Animated.View>
  );
}

const r = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: 18, padding: 14, gap: 10 },
  moved: { backgroundColor: '#FFF8F2', borderWidth: 1.5, borderColor: '#F3C6A8' },
  hint: { width: 120, borderRadius: 18, justifyContent: 'center', paddingHorizontal: 20 },
});
