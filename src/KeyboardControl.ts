import { keyboard, Key } from '@nut-tree-fork/nut-js';

const isMac = process.platform === 'darwin';

// Complete key mapping including all possible keys
const KEY_MAP: Record<string, Key> = {
  // Basic keys
  Return: Key.Return,
  Tab: Key.Tab,
  Space: Key.Space,
  Backspace: Key.Backspace,
  Delete: Key.Delete,
  Escape: Key.Escape,
  Enter: Key.Return,
  
  // Arrow keys
  ArrowUp: Key.Up,
  ArrowDown: Key.Down,
  ArrowLeft: Key.Left,
  ArrowRight: Key.Right,
  
  // Modifier keys
  Control: Key.LeftControl,
  RightControl: Key.RightControl,
  Command: isMac ? Key.LeftSuper : Key.LeftControl,
  Cmd: isMac ? Key.LeftSuper : Key.LeftControl,
  Super: Key.LeftSuper,
  RightSuper: Key.RightSuper,
  Alt: Key.LeftAlt,  // Changed from Key.Alt to Key.LeftAlt
  RightAlt: Key.RightAlt,
  Shift: Key.LeftShift,
  RightShift: Key.RightShift,

  // Function keys
  F1: Key.F1,
  F2: Key.F2,
  F3: Key.F3,
  F4: Key.F4,
  F5: Key.F5,
  F6: Key.F6,
  F7: Key.F7,
  F8: Key.F8,
  F9: Key.F9,
  F10: Key.F10,
  F11: Key.F11,
  F12: Key.F12,
  
  // Common symbols
  Add: Key.Add,
  Minus: Key.Minus,
  Equal: Key.Equal,
  Period: Key.Period,
  Comma: Key.Comma,
  Slash: Key.Slash,
  Backslash: Key.Backslash,
  BracketLeft: Key.LeftBracket,
  BracketRight: Key.RightBracket,
  Quote: Key.Quote,
  Semicolon: Key.Semicolon,

  // Number keys
  0: Key.Num0,
  1: Key.Num1,
  2: Key.Num2,
  3: Key.Num3,
  4: Key.Num4,
  5: Key.Num5,
  6: Key.Num6,
  7: Key.Num7,
  8: Key.Num8,
  9: Key.Num9,

   // Alphabet keys (combined uppercase and lowercase)
   A: Key.A, a: Key.A,
   B: Key.B, b: Key.B,
   C: Key.C, c: Key.C,
   D: Key.D, d: Key.D,
   E: Key.E, e: Key.E,
   F: Key.F, f: Key.F,
   G: Key.G, g: Key.G,
   H: Key.H, h: Key.H,
   I: Key.I, i: Key.I,
   J: Key.J, j: Key.J,
   K: Key.K, k: Key.K,
   L: Key.L, l: Key.L,
   M: Key.M, m: Key.M,
   N: Key.N, n: Key.N,
   O: Key.O, o: Key.O,
   P: Key.P, p: Key.P,
   Q: Key.Q, q: Key.Q,
   R: Key.R, r: Key.R,
   S: Key.S, s: Key.S,
   T: Key.T, t: Key.T,
   U: Key.U, u: Key.U,
   V: Key.V, v: Key.V,
   W: Key.W, w: Key.W,
   X: Key.X, x: Key.X,
   Y: Key.Y, y: Key.Y,
   Z: Key.Z, z: Key.Z
};

export class KeyboardControl {
  private defaultDelay: number = 500;
  private fastDelay: number = 0;

  constructor() {
    keyboard.config.autoDelayMs = this.defaultDelay;
  }

  /**
   * Type text with optional delay configuration
   */
  async type(text: string, fast: boolean = false): Promise<void> {
    try {
      keyboard.config.autoDelayMs = fast ? this.fastDelay : this.defaultDelay;
      await keyboard.type(text);
    } finally {
      keyboard.config.autoDelayMs = this.defaultDelay;
    }
  }

  /**
   * Press and release a combination of keys
   */
  async pressKeys(...keys: string[]): Promise<void> {
    const keySequence = this.parseKeySequence(keys);
    try {
      await keyboard.pressKey(...keySequence);
      await keyboard.releaseKey(...keySequence);
    } catch (error) {
      console.error('Error pressing keys:', error);
      throw new Error(`Failed to press keys: ${keys.join('+')}`);
    }
  }

  /**
   * Hold down modifier keys, press a key, then release all
   */
  async pressWithModifiers(key: string, modifiers: string[]): Promise<void> {
    const modifierKeys = modifiers.map(mod => this.mapKey(this.normalizeKeyName(mod)));
    const targetKey = this.mapKey(this.normalizeKeyName(key));
    
    try {
      // Press modifiers
      await keyboard.pressKey(...modifierKeys);
      
      // Press and release target key
      await keyboard.pressKey(targetKey);
      await keyboard.releaseKey(targetKey);
      
      // Release modifiers
      await keyboard.releaseKey(...modifierKeys);
    } catch (error) {
      // Ensure all keys are released in case of error
      await keyboard.releaseKey(...modifierKeys, targetKey);
      throw error;
    }
  }

  /**
   * Focus the browser address bar using multiple methods
   */
  async focusAddressBar(): Promise<void> {
    const attempts = [
      // Primary method: Standard shortcuts
      async () => {
        if (isMac) {
          await this.pressWithModifiers('L', ['Command']);
        } else {
          await this.pressWithModifiers('L', ['Control']);
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      },
      // Alternative: Alt+D works in most browsers
      async () => {
        await this.pressWithModifiers('D', ['Alt']);
        await new Promise(resolve => setTimeout(resolve, 100));
      },
      // Fallback: F6 key
      async () => {
        await this.pressKeys('F6');
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    ];

    // Try each method in sequence
    for (const attempt of attempts) {
      try {
        await attempt();
        // Add small delay between attempts
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (error) {
        console.error('Focus attempt failed:', error);
        continue;
      }
    }
  }

  /**
   * Handle special character input
   */
  async typeSpecialChar(char: string): Promise<void> {
    // Handle special characters that need shift key
    const specialChars: Record<string, { key: string; withShift: boolean }> = {
      '!': { key: '1', withShift: true },
      '@': { key: '2', withShift: true },
      '#': { key: '3', withShift: true },
      '$': { key: '4', withShift: true },
      '%': { key: '5', withShift: true },
      '^': { key: '6', withShift: true },
      '&': { key: '7', withShift: true },
      '*': { key: '8', withShift: true },
      '(': { key: '9', withShift: true },
      ')': { key: '0', withShift: true },
      '_': { key: 'Minus', withShift: true },
      '+': { key: 'Equal', withShift: true },
      '{': { key: 'LeftBracket', withShift: true },
      '}': { key: 'RightBracket', withShift: true },
      '|': { key: 'Backslash', withShift: true },
      ':': { key: 'Semicolon', withShift: true },
      '"': { key: 'Quote', withShift: true },
      '<': { key: 'Comma', withShift: true },
      '>': { key: 'Period', withShift: true },
      '?': { key: 'Slash', withShift: true },
    };

    const specialChar = specialChars[char];
    if (specialChar) {
      if (specialChar.withShift) {
        await this.pressWithModifiers(specialChar.key, ['Shift']);
      } else {
        await this.pressKeys(specialChar.key);
      }
    } else {
      // For normal characters, use regular typing
      await this.type(char);
    }
  }

  /**
   * Browser-specific shortcuts
   */
  async newTab(): Promise<void> {
    if (isMac) {
      await this.pressWithModifiers('T', ['Command']);
    } else {
      await this.pressWithModifiers('T', ['Control']);
    }
  }

  async closeTab(): Promise<void> {
    if (isMac) {
      await this.pressWithModifiers('W', ['Command']);
    } else {
      await this.pressWithModifiers('W', ['Control']);
    }
  }

  async refresh(): Promise<void> {
    if (isMac) {
      await this.pressWithModifiers('R', ['Command']);
    } else {
      await this.pressWithModifiers('R', ['Control']);
    }
  }

  /**
   * Normalize key names to match our mapping
   */
  private normalizeKeyName(key: string): string {
    const keyMap: Record<string, string> = {
      'ctrl': 'Control',
      'ctl': 'Control',
      'cmd': 'Command',
      'command': 'Command',
      'win': 'Command',
      'windows': 'Command',
      'esc': 'Escape',
      'break': 'Pause',
      'ins': 'Insert',
      'del': 'Delete',
      'return': 'Return',
      'enter': 'Return'
    };
    
    return keyMap[key.toLowerCase()] || key;
  }

  /**
   * Parse a key sequence into Key objects
   */
  private parseKeySequence(keys: string[]): Key[] {
    return keys.map(key => this.mapKey(this.normalizeKeyName(key)));
  }

  /**
   * Map a key string to the corresponding nut-js Key
   */
  private mapKey(key: string): Key {
    const normalizedKey = key.charAt(0).toUpperCase() + key.slice(1);
    const mappedKey = KEY_MAP[normalizedKey];
    
    if (!mappedKey) {
      throw new Error(`Unknown key: ${key}`);
    }
    return mappedKey;
  }

  /**
   * Reset keyboard state by releasing all keys
   */
  async reset(): Promise<void> {
    const allKeys = Object.values(KEY_MAP);
    await keyboard.releaseKey(...allKeys);
  }
}