import { createStore, StoreApi } from 'zustand/vanilla';
import { createDispatch } from 'zutron/main';
import { AppState } from './types';
import { runAgent } from './runAgent';

// Rest of create.ts content...

// Add index signature to extend AppState
export interface ExtendedAppState extends AppState {
  [key: string]: any;
}

export const store = createStore<ExtendedAppState>((set, get) => ({
  instructions: null,
  fullyAuto: true,
  running: false,
  error: null,
  runHistory: [],
  RUN_AGENT: async () => {
    const { runAgent } = await import('./runAgent');
    await runAgent(set, get);
  },
  STOP_RUN: () => set({ running: false }),
  SET_INSTRUCTIONS: (instructions) => set({ instructions }),
  SET_FULLY_AUTO: (fullyAuto) => {
    set({ fullyAuto: fullyAuto ?? true });
  },
  CLEAR_HISTORY: () => set({ runHistory: [] }),
}));

export const dispatch = createDispatch(store as unknown as StoreApi<Record<string, unknown>>);