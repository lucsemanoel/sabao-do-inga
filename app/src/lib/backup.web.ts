export const clearSharedCopies = () => {};

/** No navegador, compartilhar seria só baixar outro arquivo. */
export const canShare = false;

/** O navegador guarda sempre nos Downloads. */
export const needsFolder = () => false;

export async function saveVcf(name: string, text: string) {
  await shareText(name, text, 'text/vcard');
  return true;
}

export async function shareText(name: string, text: string, type = 'application/json') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export const pickText = () =>
  new Promise<string | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => resolve(input.files?.[0]?.text() ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
