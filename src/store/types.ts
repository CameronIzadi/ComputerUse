import { BetaMessageParam, BetaContentBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages';

// Rest of types.ts content...

export interface Resolution {
  width: number;
  height: number;
}

export type Action = 
  | "key"
  | "type"
  | "mouse_move"
  | "left_click"
  | "left_click_drag"
  | "right_click"
  | "middle_click"
  | "double_click"
  | "screenshot"
  | "cursor_position";

  export type NextAction =
  | { type: 'key'; text: string }
  | { type: 'type'; text: string }
  | { type: 'mouse_move'; x: number; y: number }
  | { type: 'left_click' }
  | { type: 'left_click_drag'; x: number; y: number }
  | { type: 'right_click' }
  | { type: 'middle_click' }
  | { type: 'double_click' }
  | { type: 'screenshot' }
  | { type: 'cursor_position' }
  | { type: 'finish' }
  | { type: 'error'; message: string };

export interface Resolution {
  width: number;
  height: number;
}

export interface ToolResult {
  output?: string;
  error?: string;
  base64_image?: string;
  system?: string;
}

export interface AppState {
  instructions: string | null;
  fullyAuto: boolean;
  running: boolean;
  error: string | null;
  runHistory: BetaMessageParam[];

  RUN_AGENT: () => void;
  STOP_RUN: () => void;
  SET_INSTRUCTIONS: (instructions: string) => void;
  SET_FULLY_AUTO: (fullyAuto: boolean) => void;
  CLEAR_HISTORY: () => void;
}

export interface IpcRendererEvent extends Event {
  sender: any;
  senderId: number;
}
