import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { Body, Btn, Chip, Field, Header, Panel, s, T } from '../components/ui';
import { pickText, shareText } from '../lib/backup';
import { decodeBackup, encodeBackup } from '../lib/backup-format';
import { plural } from '../lib/domain';
import { askForReminders, remindersAllowed } from '../lib/reminders';
import { restore, setReminderHour, useStore } from '../lib/store';
import { signIn, signOut, syncNow, useSync } from '../lib/sync';
import { color } from '../lib/theme';
import { askConfirm, showToast } from '../lib/ui-store';

function Reminders() {
  const hour = useStore((x) => x.reminderHour);
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    void remindersAllowed().then(setAllowed);
  }, []);
  return (
    <Panel>
      <T v="heading">Aviso do dia de cobrança</T>
      <T c={color.muted}>Chega na hora escolhida, também para quem foi repassado, e funciona sem internet.</T>
      <View style={s.wrap}>
        {[5, 6, 7, 8, 9].map((h) => <Chip key={h} title={`${h}h`} selected={h === hour} onPress={() => setReminderHour(h)} />)}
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
  );
}

function FileCopy() {
  const demo = useStore((x) => x.demo);
  const save = async () => {
    const { records, today } = useStore.getState();
    try {
      await shareText(`sabao-do-inga-${today}.json`, encodeBackup([...records.values()]));
    } catch {
      showToast('Não consegui salvar a cópia. Tente de novo.');
    }
  };
  const bring = async () => {
    const text = await pickText().catch(() => '');
    if (text === null) return;
    const copy = decodeBackup(text);
    if (!copy) return showToast('Esse arquivo não é uma cópia do Sabão do Ingá.');
    const people = copy.filter((r) => r.kind === 'customer' && !r.deleted).length;
    askConfirm({
      title: 'Voltar esta cópia?', action: 'Voltar a cópia',
      message: `Ela tem ${plural(people, 'cliente', 'clientes')}. O que está na cópia volta a ficar como era, inclusive cartões que foram pagos depois. O que você cadastrou depois dela continua no app.`,
      onConfirm: () => { restore(copy); showToast('Cópia de volta no app.'); },
    });
  };
  return (
    <Panel>
      <T v="heading">Cópia em arquivo</T>
      <T c={color.muted}>Guarde no Google Drive ou onde quiser. O arquivo tem os dados dos clientes, então não mande para outras pessoas.</T>
      {demo ? (
        <T c={color.orange}>Apague os dados de exemplo no Resumo para usar a cópia.</T>
      ) : (
        <>
          <Btn title="Salvar uma cópia agora" icon="download-outline" onPress={() => void save()} />
          <Btn title="Voltar uma cópia guardada" icon="folder-open-outline" tone="plain" onPress={() => void bring()} />
        </>
      )}
    </Panel>
  );
}

function Account() {
  const { account, status, error, lastSync } = useSync();
  const demo = useStore((x) => x.demo);
  const pending = useStore((x) => [...x.records.values()].filter((r) => r.dirty).length);
  const [url, setUrl] = useState(process.env.EXPO_PUBLIC_API_URL ?? '');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (account)
    return (
      <Panel>
        <T v="heading">Cópia dos dados ligada</T>
        <T c={color.muted}>
          {status === 'syncing' ? 'Enviando agora...'
            : status === 'offline' ? 'Sem conexão com o servidor. Tudo está salvo no celular e será enviado depois.'
            : pending ? 'Tem alterações esperando para ser enviadas.'
            : 'Tudo enviado.'}
          {lastSync ? ` Última cópia: ${new Date(lastSync).toLocaleString('pt-BR')}.` : ''}
        </T>
        {!!error && <T c={color.red}>{error}</T>}
        <T>Conta: <T v="strong">{account.login}</T></T>
        <Btn title="Enviar agora" icon="cloud-upload-outline" disabled={status === 'syncing'} onPress={() => void syncNow()} />
        <Btn title="Sair da conta" tone="plain" onPress={() => void signOut()} />
      </Panel>
    );

  const enter = async () => {
    setBusy(true);
    setMessage((await signIn(url, login, password)) ?? '');
    setBusy(false);
  };
  return (
    <Panel>
      <T v="heading">Cópia dos dados no servidor</T>
      <T c={color.muted}>
        O app funciona sem isso. Com a conta ligada, os clientes não se perdem se o celular quebrar e aparecem em outro aparelho.
      </T>
      {demo ? (
        <T c={color.orange}>Apague os dados de exemplo no Resumo antes de ligar a cópia.</T>
      ) : (
        <>
          <Field label="Endereço do servidor" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://..." />
          <Field label="Usuário" value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false} />
          <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
          {!!(message || error) && <T v="strong" c={color.red}>{message || error}</T>}
          <Btn title={busy ? 'Entrando...' : 'Ligar cópia'} disabled={busy || !url.trim() || !login.trim() || !password} onPress={enter} />
        </>
      )}
    </Panel>
  );
}

export default function Ajustes() {
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Header back title="Avisos e cópia" />
      <Body>
        <Reminders />
        <FileCopy />
        <Account />
      </Body>
    </KeyboardAvoidingView>
  );
}
