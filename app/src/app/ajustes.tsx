import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { Body, Btn, Field, Header, Panel, T } from '../components/ui';
import { canShare, needsFolder, pickText, readText, saveCopy, shareText } from '../lib/backup';
import { COPY_FOLDER, decodeBackup, encodeBackup } from '../lib/backup-format';
import { describeRecords, timeNow } from '../lib/domain';
import { restore, useStore } from '../lib/store';
import { signIn, signOut, syncNow, useSync } from '../lib/sync';
import { color } from '../lib/theme';
import { askConfirm, showToast, useUi } from '../lib/ui-store';

function FileCopy() {
  const records = useStore((x) => x.records);
  const now = describeRecords([...records.values()]);
  /** Com a hora no nome, uma cópia não fica por cima da outra. */
  const copyName = () => `sabao-do-inga-${useStore.getState().today}-${timeNow().replace(':', 'h')}.json`;
  const all = () => [...useStore.getState().records.values()];
  const failed = () => showToast('Não consegui salvar a cópia. Tente de novo.');
  const saveNow = () =>
    saveCopy(copyName(), encodeBackup(all())).then((ok) => {
      if (ok) showToast(canShare ? `Cópia salva na pasta ${COPY_FOLDER}.` : 'Cópia salva nos Downloads.');
    }, failed);
  const save = () => {
    if (!needsFolder()) return void saveNow();
    askConfirm({
      title: `Pasta ${COPY_FOLDER}`, action: 'Escolher o lugar',
      message: `O celular vai mostrar as pastas dele. Escolha uma, como Documentos, toque em "Usar esta pasta" e depois em "Permitir". O app cria a pasta ${COPY_FOLDER} dentro dela.\n\nÉ só nesta vez: as próximas cópias vão direto para lá.`,
      onConfirm: () => void saveNow(),
    });
  };
  const share = () => shareText(copyName(), encodeBackup(all())).catch(failed);
  const review = (text: string) => {
    const copy = decodeBackup(text);
    if (!copy) return showToast('Esse arquivo não é uma cópia do Sabão do Ingá.');
    askConfirm({
      title: 'Conferir a cópia', action: 'Usar esta cópia no app',
      message: `Nesta cópia: ${describeRecords(copy)}.\n\nNo app agora: ${describeRecords(all())}.\n\nSe era só para conferir, toque em Voltar: nada muda. Se usar esta cópia, o que está nela volta a ficar como era, inclusive cartões que foram pagos depois. O que você cadastrou depois dela continua no app.`,
      onConfirm: () => { restore(copy); showToast('Cópia de volta no app.'); },
    });
  };
  const bring = async () => {
    const text = await pickText().catch(() => '');
    if (text !== null) review(text);
  };
  const opened = useUi((x) => x.openedCopy);
  useEffect(() => {
    // Lê uma vez só, mesmo que esta tela esteja aberta duas vezes.
    const uri = useUi.getState().openedCopy;
    if (!uri) return;
    useUi.setState({ openedCopy: null });
    readText(uri).then(review, () => showToast('Não consegui abrir a cópia. Tente por "Conferir ou voltar uma cópia".'));
  }, [opened]);
  return (
    <Panel>
      <T v="heading">Cópia em arquivo</T>
      <T c={color.muted}>{`Salva um arquivo do Sabão do Ingá ${canShare ? `na pasta ${COPY_FOLDER}, no celular` : 'nos Downloads'}, sem mexer nos seus contatos. Vai tudo: cidades, clientes, cartões e produtos. Não mande para outras pessoas.`}</T>
      <T v="strong">{`No app agora: ${now}.`}</T>
      <Btn title="Salvar uma cópia agora" icon="download-outline" onPress={save} />
      {canShare && <Btn title="Mandar para o e-mail ou Drive" icon="share-outline" tone="plain" onPress={() => void share()} />}
      <Btn title="Conferir ou voltar uma cópia" icon="folder-open-outline" tone="plain" onPress={() => void bring()} />
      <T v="small" c={color.muted}>{`${canShare ? 'Para voltar uma cópia, toque no arquivo dela no celular e escolha o Sabão do Ingá, ou abra por aqui' : 'Para voltar uma cópia, escolha o arquivo'}. Antes de mudar qualquer coisa, aparece o que tem nela.`}</T>
    </Panel>
  );
}

function Account() {
  const { account, status, error, lastSync } = useSync();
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
      <Field label="Endereço do servidor" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://..." />
      <Field label="Usuário" value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false} />
      <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      {!!(message || error) && <T v="strong" c={color.red}>{message || error}</T>}
      <Btn title={busy ? 'Entrando...' : 'Ligar cópia'} disabled={busy || !url.trim() || !login.trim() || !password} onPress={enter} />
    </Panel>
  );
}

export default function Ajustes() {
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Header back title="Cópia dos dados" />
      <Body>
        <FileCopy />
        <Account />
      </Body>
    </KeyboardAvoidingView>
  );
}
