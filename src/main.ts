import { app, BrowserWindow, ipcMain, desktopCapturer, screen } from 'electron';
import path from 'path';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import { BetaMessage, BetaMessageParam, BetaContentBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { store } from './store/create';
import { MouseControl } from './mouseControl';
import { KeyboardControl } from './KeyboardControl';

dotenv.config();

let mainWindow: BrowserWindow | null = null;
const mouseControl = new MouseControl();
const keyboardControl = new KeyboardControl();
const isMac = process.platform === 'darwin';



// Add function to capture screenshot
async function getScreenshot(): Promise<string> {
  const { width, height } = mouseControl.getAiResolution();
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height }
    });
    
    const primarySource = sources[0];
    if (!primarySource) {
      throw new Error('No primary display found');
    }

    const screenshot = primarySource.thumbnail;
    return screenshot.toPNG().toString('base64');
  } catch (error) {
    console.error('Screenshot error:', error);
    throw new Error('Failed to capture screenshot');
  }
}

const createWindow = (): void => {
  // Initialize mouse control after app is ready
  mouseControl.initialize();

  // Get the primary display's work area (screen size minus taskbar/dock)
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width: 350,  // Fixed width
    height: 600, // Fixed height
    x: width - 350, // Position from right edge
    y: 0, // Position from top edge
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    titleBarStyle: 'hidden',
    frame: false,
    alwaysOnTop: true, // Keep window on top
    resizable: false,
    title: "Cameron's Brain"
  });

  mainWindow.loadFile('index.html');
  
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  // Set up IPC handlers for window controls
  ipcMain.handle('minimize-window', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('close-window', () => {
    mainWindow?.close();
  });
};

function sendToRenderer(window: BrowserWindow | null, message: string) {
  if (window) {
    window.webContents.send('update-chat', message);
  }
}


async function handleToolUse(toolUse: any): Promise<any> {
  console.log('Processing tool use:', JSON.stringify(toolUse, null, 2));
  
  if (toolUse.name !== 'computer') {
    throw new Error(`Unexpected tool: ${toolUse.name}`);
  }

  const input = toolUse.input;
  console.log('Tool input:', input);

  try {
    // Handle URL typing specially
    if (input.action === 'type' && 
        typeof input.text === 'string' && 
        (input.text.includes('.com') || input.text.includes('www.'))) {
      sendToRenderer(mainWindow, 'Focusing address bar for URL input');
      
      // Multiple attempts to ensure focus
      for (let i = 0; i < 2; i++) {
        await keyboardControl.focusAddressBar();
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Select all existing text
      await keyboardControl.pressWithModifiers('A', [isMac ? 'Command' : 'Control']);
      await new Promise(resolve => setTimeout(resolve, 200));

      const message = `Typing URL: ${input.text}`;
      sendToRenderer(mainWindow, message);
      await keyboardControl.type(input.text, true);

      const screenshot = await getScreenshot();
      return {
        tool_use_id: toolUse.id,
        content: [
          {
            type: 'text',
            text: 'Focused address bar and typed URL'
          },
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/png',
              data: screenshot
            }
          }
        ]
      };
    }

    // Handle mouse movement to address bar
    if (input.action === 'mouse_move' && 
        input.coordinate && 
        input.coordinate[0] === 160 && 
        input.coordinate[1] === 160) {
      sendToRenderer(mainWindow, 'Using keyboard shortcut instead of clicking address bar');
      await keyboardControl.focusAddressBar();
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const screenshot = await getScreenshot();
      return {
        tool_use_id: toolUse.id,
        content: [
          {
            type: 'text',
            text: 'Used keyboard shortcut to focus address bar'
          },
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/png',
              data: screenshot
            }
          }
        ]
      };
    }

    switch (input.action) {
      case 'mouse_move':
        if (input.coordinate) {
          const message = `Moving mouse to coordinates: ${input.coordinate[0]}, ${input.coordinate[1]}`;
          sendToRenderer(mainWindow, message);
          await mouseControl.moveTo(input.coordinate[0], input.coordinate[1]);
        }
        break;

      case 'left_click':
        sendToRenderer(mainWindow, 'Performing left click');
        await mouseControl.leftClick();
        break;

      case 'right_click':
        sendToRenderer(mainWindow, 'Performing right click');
        await mouseControl.rightClick();
        break;

      case 'middle_click':
        sendToRenderer(mainWindow, 'Performing middle click');
        await mouseControl.middleClick();
        break;

      case 'double_click':
        sendToRenderer(mainWindow, 'Performing double click');
        await mouseControl.doubleClick();
        break;

      case 'left_click_drag':
        if (input.coordinate) {
          const message = `Dragging to coordinates: ${input.coordinate[0]}, ${input.coordinate[1]}`;
          sendToRenderer(mainWindow, message);
          await mouseControl.dragTo(input.coordinate[0], input.coordinate[1]);
        }
        break;

      case 'type':
        if (input.text) {
          const message = `Typing text: ${input.text}`;
          sendToRenderer(mainWindow, message);
          await keyboardControl.type(input.text, true);
        }
        break;

      case 'key':
        if (input.text) {
          const message = `Pressing keys: ${input.text}`;
          sendToRenderer(mainWindow, message);
          
          const text = input.text.toLowerCase();
          if (text === 'ctrl+l' || text === 'command+l' || text === 'alt+d') {
            await keyboardControl.focusAddressBar();
          } else if (text === 'f5' || text === 'ctrl+r' || text === 'command+r') {
            await keyboardControl.refresh();
          } else {
            const keys = input.text.split(/\s+/);
            if (keys.length === 1 && keys[0].includes('+')) {
              const [mainKey, ...modifiers] = keys[0].split('+').reverse();
              await keyboardControl.pressWithModifiers(mainKey, modifiers);
            } else {
              for (const key of keys) {
                await keyboardControl.pressKeys(key);
              }
            }
          }
        }
        break;

      case 'screenshot':
        sendToRenderer(mainWindow, 'Taking screenshot');
        break;

      default:
        throw new Error(`Unsupported action: ${input.action}`);
    }

    // Take a screenshot after each action
    await new Promise(resolve => setTimeout(resolve, 1000));
    const screenshot = await getScreenshot();
    return {
      tool_use_id: toolUse.id,
      content: [
        {
          type: 'text',
          text: 'Action completed successfully. Here is a screenshot of the result:'
        },
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: 'image/png',
            data: screenshot
          }
        }
      ]
    };
  } catch (error) {
    console.error('Error executing tool:', error);
    const errorMessage = `Error executing ${input.action}: ${error instanceof Error ? error.message : 'Unknown error'}`;
    sendToRenderer(mainWindow, errorMessage);
    return {
      tool_use_id: toolUse.id,
      is_error: true,
      content: errorMessage
    };
  }
}

ipcMain.handle('send-to-claude', async (event, userInput: string) => {
  console.log('Received message for Claude:', userInput);
  sendToRenderer(mainWindow, `User: ${userInput}`);
  
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY ?? ''
  });

  try {
    const aiResolution = mouseControl.getAiResolution();
    let messages: BetaMessageParam[] = [{
      role: "user",
      content: userInput
    }];
    let runHistory: BetaMessage[] = [];

    while (true) {
      const message = await anthropic.beta.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        tools: [
          {
            type: "computer_20241022",
            name: "computer",
            display_width_px: aiResolution.width,
            display_height_px: aiResolution.height,
            display_number: 1
          }
        ],
        messages,
        system: `The user will ask you to perform a task and you should use their computer to do so. After each step, take a screenshot and carefully evaluate if you have achieved the right outcome. Explicitly show your thinking: "I have evaluated step X..." If not correct, try again. Only when you confirm a step was executed correctly should you move on to the next one. Note that you have to click into the browser address bar before typing a URL. You should always call a tool! Always return a tool call. Remember call the finish_run tool when you have achieved the goal of the task. Do not explain you have finished the task, just call the tool. Use keyboard shortcuts to navigate whenever possible.`,
        betas: ["computer-use-2024-10-22"]
      });

      console.log('Claude response:', JSON.stringify(message, null, 2));
      runHistory.push(message);

      // Display Claude's thinking in the UI
      if (Array.isArray(message.content)) {
        for (const content of message.content) {
          if (content.type === 'text') {
            sendToRenderer(mainWindow, `Claude: ${content.text}`);
          }
        }
      }

      if (!Array.isArray(message.content)) {
        throw new Error('Unexpected message format from Claude');
      }

      const lastContent = message.content[message.content.length - 1];
      if (typeof lastContent === 'object' && lastContent.type === 'tool_use') {
        const toolResult = await handleToolUse(lastContent);
        messages.push(
          {
            role: "assistant",
            content: message.content
          },
          {
            role: "user",
            content: [
              {
                type: 'tool_result',
                ...toolResult
              }
            ]
          }
        );
      } else {
        // If no tool use, we're done
        return runHistory;
      }
    }
  } catch (error) {
    console.error('Error communicating with Claude:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    sendToRenderer(mainWindow, `Error: ${errorMessage}`);
    return { error: errorMessage };
  }
});

let appQuitting = false;

app.on('before-quit', () => {
  appQuitting = true;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' || appQuitting) {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});