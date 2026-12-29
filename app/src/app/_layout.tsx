import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ActionSheets } from '../components/ActionSheets';
import { clearSharedCopies } from '../lib/backup';
import { startReminders } from '../lib/reminders';
import { refreshToday } from '../lib/store';
import { startAutoSync, syncNow } from '../lib/sync';
import { color } from '../lib/theme';

void SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [ready, error] = useFonts({ Baloo2_700Bold, Figtree_500Medium, Figtree_700Bold });

  useEffect(() => {
    if (ready || error) void SplashScreen.hideAsync();
  }, [ready, error]);

  useEffect(() => {
    clearSharedCopies();
    const stops = [startReminders(), startAutoSync()];
    const midnight = setInterval(refreshToday, 60_000);
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshToday();
      void syncNow();
    });
    return () => {
      stops.forEach((stop) => stop());
      clearInterval(midnight);
      app.remove();
    };
  }, []);

  if (!ready && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
      <ActionSheets />
    </GestureHandlerRootView>
  );
}
