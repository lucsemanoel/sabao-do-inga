import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const folder = new Directory(Paths.cache, 'copias');

/** Apaga do celular as cópias que já foram compartilhadas. Chamada quando o app abre. */
export function clearSharedCopies() {
  if (folder.exists) folder.delete();
}

/** Abre o "compartilhar" do celular: Drive, WhatsApp, e-mail ou arquivos. */
export async function shareText(name: string, text: string) {
  if (!folder.exists) folder.create();
  const file = new File(folder, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar a cópia' });
}

export async function pickText(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0]!.uri);
  const text = await file.text();
  file.delete(); // É só a cópia temporária; o arquivo original fica onde está.
  return text;
}
