import { app, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';
import type { MenuCommand } from '../../src/types/ipc';

export function buildApplicationMenu(getMainWindow: () => BrowserWindow | null): void {
  const send = (command: MenuCommand): void => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('menu:command', command);
    }
  };

  const isMac = process.platform === 'darwin';

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? ([
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { label: 'Settings…', accelerator: 'Cmd+,', click: () => send('open-settings') },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' }
            ]
          }
        ] as MenuItemConstructorOptions[])
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Design File', accelerator: 'CmdOrCtrl+N', click: () => send('new-design') },
        { label: 'New Whiteboard', click: () => send('new-whiteboard') },
        { label: 'New Prototype', click: () => send('new-prototype') },
        { type: 'separator' },
        { label: 'New Project…', accelerator: 'CmdOrCtrl+Shift+P', click: () => send('new-project') },
        { label: 'New Folder…', accelerator: 'CmdOrCtrl+Shift+N', click: () => send('new-folder') },
        { type: 'separator' },
        { label: 'Import .draftloom Backup…', click: () => send('import-backup') },
        { label: 'Export Workspace Backup…', click: () => send('export-workspace') },
        { type: 'separator' },
        ...(isMac
          ? []
          : [
              { label: 'Settings…', accelerator: 'Ctrl+,', click: () => send('open-settings') },
              { type: 'separator' as const }
            ]),
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Home / Browser', accelerator: 'CmdOrCtrl+1', click: () => send('go-home') },
        { label: 'Command Search…', accelerator: 'CmdOrCtrl+K', click: () => send('command-palette') },
        { type: 'separator' },
        { label: 'Toggle Light / Dark Theme', click: () => send('toggle-theme') },
        { label: 'Toggle Pro / Simple Mode', click: () => send('toggle-mode') },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ type: 'separator' as const }, { role: 'toggleDevTools' as const }])
      ]
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Welcome Tour', click: () => send('start-tour') },
        { label: 'Credits & Licenses', click: () => send('open-credits') }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
