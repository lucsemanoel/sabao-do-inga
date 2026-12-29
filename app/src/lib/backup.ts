import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Abre o "compartilhar" do celular: Drive, WhatsApp, e-mail ou arquivos. */
export async function shareText(name: string, text: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar a cópia' });
}

export async function pickText(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  return picked.canceled ? null : new File(picked.assets[0]!.uri).text();
}
