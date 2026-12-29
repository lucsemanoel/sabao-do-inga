import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { DueRow } from '../../components/DueRow';
import { Body, Chip, Empty, Header, s, T } from '../../components/ui';
import { formatMoney, groupMoved, plural } from '../../lib/domain';
import { useData } from '../../lib/store';
import { color } from '../../lib/theme';

/** Quem não pagou no dia e marcou outra data. O cartão entra aqui sozinho ao repassar e sai quando é pago. */
export default function Repasse() {
  const { open } = useData();
  const [cityId, setCityId] = useState<string | null>(null);
  const groups = useMemo(() => groupMoved(open), [open]);
  const shown = groups.some((g) => g.city.id === cityId) ? groups.filter((g) => g.city.id === cityId) : groups;
  const count = groups.reduce((n, g) => n + g.entries.length, 0);

  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="Repasse" subtitle={`${plural(count, 'cartão repassado', 'cartões repassados')}`}>
        <T v="hero" c="#fff">{formatMoney(groups.reduce((n, g) => n + g.cents, 0))}</T>
      </Header>
      <Body>
        {groups.length > 1 && (
          <View style={s.wrap}>
            <Chip title="Todas" selected={shown.length === groups.length} onPress={() => setCityId(null)} />
            {groups.map((g) => (
              <Chip
                key={g.city.id} title={`${g.city.name} (${g.entries.length})`} selected={g.city.id === cityId}
                onPress={() => setCityId(g.city.id)}
              />
            ))}
          </View>
        )}
        {shown.map((g) => (
          <View key={g.city.id} style={{ gap: 10 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <T v="heading">{g.city.name}</T>
              <T v="strong" c={color.muted}>{formatMoney(g.cents)}</T>
            </View>
            {g.entries.map((entry) => <DueRow key={entry.card.id} entry={entry} showMove />)}
          </View>
        ))}
        {!count && (
          <Empty icon="calendar" title="Ninguém repassado">Quando você repassar um cliente para outro dia, ele aparece aqui.</Empty>
        )}
      </Body>
    </View>
  );
}
