import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { addDays, buildReminders, toDate } from './domain';
import { getData, useStore } from './store';

const CHANNEL = 'cobrancas';
/** O iPhone guarda no máximo 64 avisos marcados. */
const MAX = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function remindersAllowed() {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** No Android, som e vibração ficam no canal. Chamar de novo não apaga o toque que a pessoa escolheu. */
async function createChannel() {
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Dia de cobrança', importance: Notifications.AndroidImportance.HIGH,
    });
}

/** Abre a tela do Android em que se escolhe o toque deste aviso. Se ela não abrir, abre as configurações do app. */
export async function openSoundSettings() {
  try {
    await createChannel();
    await Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: Constants.expoConfig?.android?.package ?? '' },
      { key: 'android.provider.extra.CHANNEL_ID', value: CHANNEL },
    ]);
  } catch {
    await Linking.openSettings();
  }
  return true;
}

export async function askForReminders() {
  await createChannel();
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) await rescheduleReminders();
  return granted;
}

let queue: Promise<unknown> = Promise.resolve();
/** Os avisos ficam marcados no próprio aparelho, então chegam sem internet e com o app fechado. */
export function rescheduleReminders() {
  queue = queue.then(schedule).catch((error) => console.warn('Avisos não foram marcados', error));
  return queue;
}

async function schedule() {
  if (!(await remindersAllowed())) return;
  const { today, reminderHour } = useStore.getState();
  const at = (iso: string) => toDate(iso).setHours(reminderHour, 0, 0, 0);
  const from = at(today) > Date.now() ? today : addDays(today, 1);
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of buildReminders(getData().open, from, MAX))
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at(r.date), channelId: CHANNEL },
    });
}

export function startReminders() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = useStore.subscribe((s, before) => {
    if (s.records === before.records && s.reminderHour === before.reminderHour && s.today === before.today) return;
    clearTimeout(timer);
    timer = setTimeout(rescheduleReminders, 800);
  });
  void rescheduleReminders();
  return () => {
    unsubscribe();
    clearTimeout(timer);
  };
}
