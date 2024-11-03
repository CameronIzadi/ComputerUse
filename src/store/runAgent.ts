import { BetaMessage, BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { Button, Key, keyboard, mouse, Point } from '@nut-tree-fork/nut-js';
import { desktopCapturer, screen } from 'electron';
import { anthropic } from './anthropic';
import { AppState, NextAction, Resolution } from './types';  // Added Resolution import
import { extractAction } from './extractAction'
import { KeyboardControl } from '../KeyboardControl';


// Rest of the file stays the same...

// Rest of runAgent.ts content...

const MAX_STEPS = 50;
const TYPING_DELAY = 0;
const KEY_MAP: Record<string, Key> = {
  Return: Key.Enter,
  Tab: Key.Tab,
  Space: Key.Space,
  Backspace: Key.Backspace,
  Delete: Key.Delete,
  ArrowUp: Key.Up,
  ArrowDown: Key.Down,
  ArrowLeft: Key.Left,
  ArrowRight: Key.Right,
  Escape: Key.Escape,
  Enter: Key.Enter
};

const MAX_SCALING_TARGETS: Record<string, Resolution> = {
  XGA: { width: 1024, height: 768 },    // 4:3
  WXGA: { width: 1280, height: 800 },   // 16:10
  FWXGA: { width: 1366, height: 768 },  // ~16:9
};

const SCALE_DESTINATION = MAX_SCALING_TARGETS.FWXGA;

function getScreenDimensions(): Resolution {
  const primaryDisplay = screen.getPrimaryDisplay();
  return primaryDisplay.size;
}

function getAiScaledScreenDimensions(): Resolution {
  const { width, height } = getScreenDimensions();
  const aspectRatio = width / height;

  let scaledWidth: number;
  let scaledHeight: number;

  if (aspectRatio > 1280 / 800) {
    scaledWidth = 1280;
    scaledHeight = Math.round(1280 / aspectRatio);
  } else {
    scaledHeight = 800;
    scaledWidth = Math.round(800 * aspectRatio);
  }

  return { width: scaledWidth, height: scaledHeight };
}

const getScreenshot = async (): Promise<string> => {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;
  const aiDimensions = getAiScaledScreenDimensions();

  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height },
    });
    
    const primarySource = sources[0];
    if (!primarySource) {
      throw new Error('No primary display found');
    }

    const screenshot = primarySource.thumbnail;
    const resizedScreenshot = screenshot.resize(aiDimensions);
    return resizedScreenshot.toPNG().toString('base64');
  } catch (error) {
    console.error('Screenshot error:', error);
    throw new Error('Failed to capture screenshot');
  }
};

const mapToAiSpace = (x: number, y: number): { x: number; y: number } => {
  const { width, height } = getScreenDimensions();
  const aiDimensions = getAiScaledScreenDimensions();
  return {
    x: Math.round((x * aiDimensions.width) / width),
    y: Math.round((y * aiDimensions.height) / height),
  };
};

const mapFromAiSpace = (x: number, y: number): { x: number; y: number } => {
  const { width, height } = getScreenDimensions();
  const aiDimensions = getAiScaledScreenDimensions();
  return {
    x: Math.round((x * width) / aiDimensions.width),
    y: Math.round((y * height) / aiDimensions.height),
  };
};

const keyboardControl = new KeyboardControl();

const performAction = async (action: NextAction): Promise<void> => {
  try {
    switch (action.type) {
      case 'mouse_move': {
        const { x, y } = mapFromAiSpace(action.x, action.y);
        await mouse.setPosition(new Point(x, y));
        break;
      }
      case 'left_click_drag': {
        const { x, y } = mapFromAiSpace(action.x, action.y);
        const currentPosition = await mouse.getPosition();
        await mouse.drag([currentPosition, new Point(x, y)]);
        break;
      }
      case 'left_click':
        await mouse.leftClick();
        break;
      case 'right_click':
        await mouse.rightClick();
        break;
      case 'middle_click':
        await mouse.click(Button.MIDDLE);
        break;
      case 'double_click':
        await mouse.doubleClick(Button.LEFT);
        break;
      case 'type': {
        // Use our new KeyboardControl class for typing
        await keyboardControl.type(action.text, true); // true for fast typing
        break;
      }
      case 'key': {
        const keys = action.text.split('+');
        if (keys.length > 1) {
          // Handle key combinations (e.g., "Cmd+C")
          const [key, ...modifiers] = keys.reverse(); // Last key is the main key
          await keyboardControl.pressWithModifiers(key, modifiers);
        } else {
          // Handle single key
          await keyboardControl.pressKeys(action.text);
        }
        break;
      }
      case 'screenshot':
      case 'cursor_position':
        // These are handled separately
        break;
      default:
        throw new Error(`Unsupported action: ${(action as any).type}`);
    }
  } catch (error) {
    console.error('Action error:', error);
    throw error;
  }
};

const promptForAction = async (
  runHistory: BetaMessageParam[],
): Promise<BetaMessageParam> => {
  const historyWithoutImages = runHistory.map((msg, index) => {
    if (index === runHistory.length - 1) return msg;
    if (Array.isArray(msg.content)) {
      return {
        ...msg,
        content: msg.content.map((item) => {
          if (typeof item !== 'string' && item.type === 'tool_result' && Array.isArray(item.content)) {
            return {
              ...item,
              content: item.content.filter((c) => typeof c !== 'string' && c.type !== 'image'),
            };
          }
          return item;
        }),
      };
    }
    return msg;
  });

  const aiDimensions = getAiScaledScreenDimensions();
  
  const message = await anthropic.beta.messages.create({
    model: "claude-3-5-sonnet-20241022",
    max_tokens: 1024,
    tools: [
      {
        type: "computer_20241022",
        name: "computer",
        display_width_px: aiDimensions.width,
        display_height_px: aiDimensions.height,
        display_number: 1
      }
    ],
    messages: historyWithoutImages,
    system: `The user will ask you to perform a task and you should use their computer to do so. After each step, take a screenshot and carefully evaluate if you have achieved the right outcome. Explicitly show your thinking: "I have evaluated step X..." If not correct, try again. Only when you confirm a step was executed correctly should you move on to the next one. Note that you have to click into the browser address bar before typing a URL. You should always call a tool! Always return a tool call. Remember call the finish_run tool when you have achieved the goal of the task. Do not explain you have finished the task, just call the tool. Use keyboard shortcuts to navigate whenever possible.`,
    betas: ["computer-use-2024-10-22"]
  });

  return { content: message.content, role: message.role };
};

export const runAgent = async (
  setState: (state: Partial<AppState>) => void,
  getState: () => AppState,
): Promise<void> => {
  setState({
    running: true,
    runHistory: [{ role: 'user', content: getState().instructions ?? '' }],
    error: null,
  });

  while (getState().running) {
    if (getState().runHistory.length >= MAX_STEPS * 2) {
      setState({
        error: 'Maximum steps exceeded',
        running: false,
      });
      break;
    }

    try {
      const message = await promptForAction(getState().runHistory);
      setState({
        runHistory: [...getState().runHistory, message],
      });

      const { action, reasoning, toolId } = extractAction(message as BetaMessage);
      console.log('REASONING:', reasoning);
      console.log('ACTION:', action);

      if (action.type === 'error') {
        setState({
          error: action.message,
          running: false,
        });
        break;
      }

      if (action.type === 'finish') {
        setState({ running: false });
        break;
      }

      if (!getState().running) break;

      await performAction(action);
      await new Promise(resolve => setTimeout(resolve, 500));

      if (!getState().running) break;

      const screenshot = await getScreenshot();
      setState({
        runHistory: [
          ...getState().runHistory,
          {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: toolId,
                content: [
                  {
                    type: 'text',
                    text: 'Here is a screenshot after the action was executed',
                  },
                  {
                    type: 'image',
                    source: {
                      type: 'base64',
                      media_type: 'image/png',
                      data: screenshot,
                    },
                  },
                ],
              },
            ],
          },
        ],
      });
    } catch (error) {
      setState({
        error: error instanceof Error ? error.message : 'An unknown error occurred',
        running: false,
      });
      break;
    }
  }
};