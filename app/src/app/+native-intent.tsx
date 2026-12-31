import { useUi } from '../lib/ui-store';

/** Tocou em uma cópia no celular e escolheu o Sabão do Ingá: abre a tela da cópia, que mostra o que tem nela antes de mudar algo. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (!/^(content|file):/.test(path)) return path;
  useUi.setState({ openedCopy: path });
  return '/ajustes';
}
