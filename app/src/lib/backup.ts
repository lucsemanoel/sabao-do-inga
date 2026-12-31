import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { COPY_FOLDER, isCopyFolder } from './backup-format';
import { getMeta, setMeta } from './storage';

/** O mesmo tipo está em `intentFilters`, no app.json: é por ele que o celular oferece o app para abrir a cópia. */
const COPY_TYPE = 'application/json';
const folder = new Directory(Paths.cache, 'copias');

/** Apaga do celular as cópias que já foram compartilhadas. Chamada quando o app abre. */
export function clearSharedCopies() {
  if (folder.exists) folder.delete();
}

export const canShare = true;

/** A pasta das cópias, se já foi escolhida e continua no celular. */
function copyFolder(): Directory | null {
  const uri = getMeta('copyFolder');
  if (!uri) return null;
  const chosen = new Directory(uri);
  return chosen.exists ? chosen : null;
}

/** Na primeira vez, o Android pergunta onde a pasta vai ficar. */
export const needsFolder = () => Platform.OS === 'android' && !copyFolder();

/** Pergunta o lugar e cria nele a pasta do Sabão. Devolve null se a pessoa desistiu. */
async function chooseFolder(): Promise<Directory | null> {
  let place: Directory;
  try {
    place = await Directory.pickDirectoryAsync('content://com.android.externalstorage.documents/document/primary%3ADocuments');
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_PICKER_CANCELLED') return null;
    throw error;
  }
  // Quem reinstalou o app já tem a pasta: usa a mesma em vez de criar outra.
  const found = [place, ...place.list()].find((x) => x instanceof Directory && isCopyFolder(x.uri)) as Directory | undefined;
  const chosen = found ?? place.createDirectory(COPY_FOLDER);
  setMeta('copyFolder', chosen.uri);
  return chosen;
}

/** Salva na pasta Sabão do Ingá, separada dos outros arquivos. Devolve false se a pessoa desistiu. */
export async function saveCopy(name: string, text: string): Promise<boolean> {
  if (Platform.OS !== 'android') {
    await shareText(name, text);
    return true;
  }
  const target = copyFolder() ?? (await chooseFolder());
  if (!target) return false;
  const file = target.createFile(name, COPY_TYPE);
  await file.write(text);
  // Lê de novo: cópia pela metade é pior do que nenhuma.
  if ((await file.text()) !== text) {
    file.delete();
    throw new Error('A cópia não foi gravada inteira.');
  }
  return true;
}

/** Abre o "compartilhar" do celular: Drive, WhatsApp, e-mail ou arquivos. */
export async function shareText(name: string, text: string) {
  if (!folder.exists) folder.create();
  const file = new File(folder, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: COPY_TYPE, dialogTitle: 'Guardar a cópia' });
}

/** Lê a cópia em que a pessoa tocou fora do app. */
export const readText = (uri: string) => new File(uri).text();

export async function pickText(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0]!.uri);
  const text = await file.text();
  file.delete(); // É só a cópia temporária; o arquivo original fica onde está.
  return text;
}
