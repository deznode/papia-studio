/**
 * Preload script - exposes safe APIs to renderer
 */
import { contextBridge, ipcRenderer } from 'electron';

const api = {
  getPythonPort: (): Promise<number> => ipcRenderer.invoke('get-python-port'),
};

contextBridge.exposeInMainWorld('api', api);

export type ElectronAPI = typeof api;
