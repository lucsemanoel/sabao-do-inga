import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatDate, longDate, monthGrid, MONTHS, plural, toDate, weekday, WEEKDAYS } from '../lib/domain';
import { useData, useToday } from '../lib/store';
import { color } from '../lib/theme';
import { buzz } from '../lib/ui-store';
import { IconBtn, s, Sheet, T, Tap } from './ui';
import Ionicons from '@expo/vector-icons/Ionicons';

/** Mês inteiro com o número de cobranças já marcadas em cada dia. */
export function Calendar({ value, onChange, min }: { value: string; onChange: (iso: string) => void; min?: string }) {
  const today = useToday();
  const { open } = useData();
  const [month, setMonth] = useState(() => {
    const d = toDate(value);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const { card } of open) map.set(card.dueDate, (map.get(card.dueDate) ?? 0) + 1);
    return map;
  }, [open]);
  const move = (by: number) => {
    const d = new Date(month.y, month.m + by, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <View style={{ gap: 6 }}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <IconBtn icon="chevron-back" label="Mês anterior" onPress={() => move(-1)} />
        <T v="heading">{`${MONTHS[month.m]} de ${month.y}`}</T>
        <IconBtn icon="chevron-forward" label="Próximo mês" onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((d) => (
          <T key={d} v="small" c={color.muted} style={c.head}>{d.slice(0, 3)}</T>
        ))}
      </View>
      {monthGrid(month.y, month.m).map((week, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {week.map((iso, j) => {
            if (!iso) return <View key={j} style={c.cell} />;
            const on = iso === value;
            const off = !!min && iso < min;
            const count = counts.get(iso) ?? 0;
            return (
              <Pressable
                key={j}
                disabled={off}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: off }}
                accessibilityLabel={`${longDate(iso)}${count ? `, ${plural(count, 'cobrança', 'cobranças')}` : ''}`}
                onPress={() => { buzz.tap(); onChange(iso); }}
                style={[c.cell, iso === today && c.today, on && c.on, off && { opacity: 0.35 }]}
              >
                <T v="strong" c={on ? '#fff' : color.ink}>{Number(iso.slice(8))}</T>
                <T c={on ? '#fff' : color.orange} style={c.count}>{count || ' '}</T>
              </Pressable>
            );
          })}
        </View>
      ))}
      <T v="small" c={color.muted}>O número laranja mostra quantas cobranças já tem no dia.</T>
    </View>
  );
}

export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 5, flex: 1 }}>
      <T v="small" c={color.muted}>{label}</T>
      <Tap onPress={() => setOpen(true)} label={`${label}: ${formatDate(value)}`} style={c.field}>
        <View style={{ flex: 1 }}>
          <T v="strong">{formatDate(value)}</T>
          <T v="small" c={color.muted}>{weekday(value)}</T>
        </View>
        <Ionicons name="calendar-outline" size={20} color={color.blue} />
      </Tap>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <Calendar value={value} onChange={(iso) => { onChange(iso); setOpen(false); }} />
      </Sheet>
    </View>
  );
}

const c = StyleSheet.create({
  head: { flex: 1, textAlign: 'center', fontSize: 13 },
  cell: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  today: { backgroundColor: color.blueSoft },
  on: { backgroundColor: color.blue },
  count: { fontSize: 12, lineHeight: 14 },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: 58, borderRadius: 12, borderWidth: 1.5,
    borderColor: color.line, paddingHorizontal: 12, backgroundColor: color.surface,
  },
});
