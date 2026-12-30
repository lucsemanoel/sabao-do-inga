import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

const folder = new Directory(Paths.cache, 'copias');

/** Apaga do celular as cópias que já foram compartilhadas. Chamada quando o app abre. */
export function clearSharedCopies() {
  if (folder.exists) folder.delete();
}

export const canShare = true;

/**
 * Abre a tela do Android de salvar arquivo: a pessoa escolhe a pasta, como ao exportar os contatos.
 * Devolve false se ela desistiu.
 */
export async function saveVcf(name: string, text: string): Promise<boolean> {
  if (Platform.OS !== 'android') {
    await shareText(name, text, 'text/vcard');
    return true;
  }
  const result = await IntentLauncher.startActivityAsync('android.intent.action.CREATE_DOCUMENT', {
    type: 'text/x-vcard', category: 'android.intent.category.OPENABLE', extra: { 'android.intent.extra.TITLE': name },
  });
  if (result.resultCode !== IntentLauncher.ResultCode.Success || !result.data) return false;
  const file = new File(result.data);
  await file.write(text);
  // Lê de novo: cópia pela metade é pior do que nenhuma.
  if ((await file.text()) !== text) throw new Error('A cópia não foi gravada inteira.');
  return true;
}

/** Abre o "compartilhar" do celular: Drive, WhatsApp, e-mail ou arquivos. */
export async function shareText(name: string, text: string, mimeType = 'application/json') {
  if (!folder.exists) folder.create();
  const file = new File(folder, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Guardar a cópia' });
}

export async function pickText(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0]!.uri);
  const text = await file.text();
  file.delete(); // É só a cópia temporária; o arquivo original fica onde está.
  return text;
}
