import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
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

export async function askForReminders() {
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Dia de cobrança', importance: Notifications.AndroidImportance.HIGH,
    });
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
