import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Body, Btn, Chip, Header, Panel, s, T } from '../components/ui';
import { askForReminders, openSoundSettings, remindersAllowed } from '../lib/reminders';
import { setReminderHour, useStore } from '../lib/store';
import { color } from '../lib/theme';
import { showToast } from '../lib/ui-store';

export default function Avisos() {
  const hour = useStore((x) => x.reminderHour);
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    void remindersAllowed().then(setAllowed);
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <Header back title="Hora e toque do aviso" />
      <Body>
        <Panel>
          <T v="heading">A que horas avisar?</T>
          <T c={color.muted}>O aviso chega nos dias que têm cobrança, também para quem foi repassado, e funciona sem internet.</T>
          <View style={s.wrap}>
            {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => <Chip key={h} title={`${h}h`} selected={h === hour} onPress={() => setReminderHour(h)} />)}
          </View>
          {!allowed && (
            <Btn
              title="Ligar avisos" icon="notifications"
              onPress={async () => {
                const ok = await askForReminders();
                setAllowed(ok);
                if (!ok) showToast('O celular bloqueou. Libere as notificações do app nas configurações dele.');
              }}
            />
          )}
        </Panel>
        <Panel>
          <T v="heading">Toque do aviso</T>
          <T c={color.muted}>O celular abre a tela do aviso. Toque em Som e escolha o que quiser.</T>
          <Btn
            title="Escolher o toque" icon="musical-notes" tone="plain"
            onPress={async () => {
              if (!(await openSoundSettings())) showToast('O toque só muda no aplicativo instalado, não neste link.');
            }}
          />
        </Panel>
      </Body>
    </View>
  );
}
