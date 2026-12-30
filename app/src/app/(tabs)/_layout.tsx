import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font } from '../../lib/theme';
import type { IconName } from '../../components/ui';

const icon = (on: IconName, off: IconName) =>
  function TabIcon({ focused, color: tint }: { focused: boolean; color: unknown }) {
    return <Ionicons name={focused ? on : off} size={25} color={tint as string} />;
  };

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.bg },
        tabBarActiveTintColor: color.blue,
        tabBarInactiveTintColor: color.muted,
        tabBarLabelStyle: { fontFamily: font.strong, fontSize: 13 },
        tabBarStyle: { height: 66 + bottom, paddingTop: 6, paddingBottom: bottom + 8, borderTopColor: color.line, backgroundColor: color.surface },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Cidades', tabBarIcon: icon('business', 'business-outline') }} />
      <Tabs.Screen name="avista" options={{ title: 'À vista', tabBarIcon: icon('cash', 'cash-outline') }} />
      <Tabs.Screen name="resumo" options={{ title: 'Resumo', tabBarIcon: icon('wallet', 'wallet-outline') }} />
      <Tabs.Screen name="produtos" options={{ title: 'Produtos', tabBarIcon: icon('pricetags', 'pricetags-outline') }} />
    </Tabs>
  );
}
