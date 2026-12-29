import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Body, Btn, Header, Panel, s, T, Tap } from '../../components/ui';
import { formatMoney, groupRoute, plural } from '../../lib/domain';
import { leaveDemo, useData, useStore, useToday } from '../../lib/store';
import { useSync } from '../../lib/sync';
import { color } from '../../lib/theme';
import { askConfirm } from '../../lib/ui-store';

const Row = ({ label, value, tint = color.ink }: { label: string; value: string; tint?: string }) => (
  <View style={[s.row, { justifyContent: 'space-between' }]}>
    <T c={color.muted}>{label}</T>
    <T v="heading" c={tint}>{value}</T>
  </View>
);

export default function Resumo() {
  const today = useToday();
  const demo = useStore((x) => x.demo);
  const account = useSync((x) => x.account);
  const { open, cards } = useData();
  const routes = groupRoute(open).sort((a, b) => b.cents - a.cents);
  const total = (list: { cents: number }[]) => list.reduce((n, x) => n + x.cents, 0);
  const late = total(groupRoute(open.filter((e) => e.card.dueDate < today)));
  const received = total(cards.flatMap((c) => c.payments).filter((p) => p.date.slice(0, 7) === today.slice(0, 7)));
  const moved = open.filter((e) => e.card.moves.length).length;

  return (
    <View style={{ flex: 1 }}>
      <Header title="Resumo" subtitle="Total a receber">
        <T v="hero" c="#fff">{formatMoney(total(routes))}</T>
      </Header>
      <Body>
        {demo && (
          <Panel style={{ backgroundColor: color.orangeSoft }}>
            <T>Você está vendo dados de exemplo. Para usar de verdade, apague o exemplo e comece do zero.</T>
            <Btn
              compact tone="warn" title="Apagar o exemplo"
              onPress={() => askConfirm({
                title: 'Apagar o exemplo?', message: 'Tudo que está no app agora será apagado, até o que você cadastrou junto com o exemplo.',
                action: 'Apagar e começar', danger: true, onConfirm: leaveDemo,
              })}
            />
          </Panel>
        )}
        <Panel>
          <Row label="Recebido neste mês" value={formatMoney(received)} tint={color.green} />
          <Row label="Em atraso" value={formatMoney(late)} tint={late ? color.red : color.ink} />
          <Row label="Cartões repassados" value={String(moved)} />
        </Panel>
        {!!routes.length && (
          <Panel style={{ gap: 0 }}>
            <T v="heading">A receber por cidade</T>
            {routes.map((r) => (
              <Tap key={r.city.id} label={r.city.name} onPress={() => router.push(`/cidade/${r.city.id}`)} style={[s.row, { minHeight: 54 }]}>
                <View style={{ flex: 1 }}>
                  <T v="strong">{r.city.name}</T>
                  <T v="small" c={color.muted}>{plural(r.entries.length, 'cartão', 'cartões')}</T>
                </View>
                <T v="strong">{formatMoney(r.cents)}</T>
                <Ionicons name="chevron-forward" size={18} color={color.muted} />
              </Tap>
            ))}
          </Panel>
        )}
        <Btn title="Produtos e preços" icon="pricetags-outline" tone="plain" onPress={() => router.push('/produtos')} />
        <Btn title={account ? 'Avisos e cópia dos dados' : 'Avisos e cópia dos dados (desligada)'} icon="settings-outline" tone="plain" onPress={() => router.push('/ajustes')} />
      </Body>
    </View>
  );
}
