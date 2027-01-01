export function isMac(): boolean {
  if (typeof navigator !== 'undefined') {
    return /mac/i.test(navigator.platform || navigator.userAgent);
  }
  return false;
}

export function modKeyLabel(): string {
  return isMac() ? '⌘' : 'Ctrl';
}

export function formatShortcut(combo: string): string {
  const mac = isMac();
  return combo
    .replaceAll('Mod+', mac ? '⌘' : 'Ctrl+')
    .replaceAll('Shift+', mac ? '⇧' : 'Shift+')
    .replaceAll('Alt+', mac ? '⌥' : 'Alt+');
}
