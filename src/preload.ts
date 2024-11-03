import { contextBridge, ipcRenderer } from 'electron';

export type Channels = 'send-to-claude' | 'update-chat';

const electronHandler = {
  sendToAssistant: (message: string) => ipcRenderer.invoke('send-to-claude', message),
  windowControls: {
    minimize: () => ipcRenderer.invoke('minimize-window'),
    close: () => ipcRenderer.invoke('close-window')
  },
  onUpdateChat: (callback: (message: string) => void) => {
    ipcRenderer.on('update-chat', (event, message) => callback(message));
    return () => {
      ipcRenderer.removeAllListeners('update-chat');
    };
  }
};

contextBridge.exposeInMainWorld('electronAPI', electronHandler);

export type ElectronHandler = typeof electronHandler;