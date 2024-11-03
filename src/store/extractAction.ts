import { BetaMessageParam, BetaContentBlock, BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { NextAction } from './types';

// Rest of extractAction.ts content...
export const extractAction = (
  message: BetaMessageParam,
): {
  action: NextAction;
  reasoning: string;
  toolId: string;
} => {
  const reasoning = Array.isArray(message.content) 
    ? message.content
        .filter((content): content is BetaContentBlock => 
          typeof content !== 'string' && content.type === 'text')
        .map(content => (content as { text: string }).text)
        .join(' ')
    : '';


  if (!Array.isArray(message.content)) {
    return {
      action: { type: 'error', message: 'No tool called' },
      reasoning,
      toolId: '',
    };
  }

  const lastMessage = message.content[message.content.length - 1];
  if (typeof lastMessage === 'string') {
    return {
      action: { type: 'error', message: 'No tool called' },
      reasoning,
      toolId: '',
    };
  }

  if (lastMessage.type !== 'tool_use') {
    return {
      action: { type: 'error', message: 'No tool called' },
      reasoning,
      toolId: '',
    };
  }

  const toolMessage = lastMessage as BetaToolUseBlock;

  if (toolMessage.name === 'finish_run') {
    const input = toolMessage.input as {
      success: boolean;
      error?: string;
    };
    if (!input.success) {
      return {
        action: {
          type: 'error',
          message: input.error ?? 'Agent encountered unknown error',
        },
        reasoning,
        toolId: toolMessage.id,
      };
    }
    return {
      action: { type: 'finish' },
      reasoning,
      toolId: toolMessage.id,
    };
  }

  if (toolMessage.name !== 'computer') {
    return {
      action: {
        type: 'error',
        message: `Wrong tool called: ${toolMessage.name}`,
      },
      reasoning,
      toolId: '',
    };
  }

  const { action, coordinate, text } = toolMessage.input as {
    action: string;
    coordinate?: [number, number];
    text?: string;
  };

  let nextAction: NextAction;
  switch (action) {
    case 'type':
    case 'key':
      if (!text) {
        nextAction = {
          type: 'error',
          message: `No text provided for ${action}`,
        };
      } else {
        nextAction = { type: action, text };
      }
      break;
    case 'mouse_move':
      if (!coordinate) {
        nextAction = { type: 'error', message: 'No coordinate provided' };
      } else {
        const [x, y] = coordinate;
        nextAction = { type: 'mouse_move', x, y };
      }
      break;
    case 'left_click':
      nextAction = { type: 'left_click' };
      break;
    case 'left_click_drag':
      if (!coordinate) {
        nextAction = {
          type: 'error',
          message: 'No coordinate provided for drag',
        };
      } else {
        const [x, y] = coordinate;
        nextAction = { type: 'left_click_drag', x, y };
      }
      break;
    case 'right_click':
      nextAction = { type: 'right_click' };
      break;
    case 'middle_click':
      nextAction = { type: 'middle_click' };
      break;
    case 'double_click':
      nextAction = { type: 'double_click' };
      break;
    case 'screenshot':
      nextAction = { type: 'screenshot' };
      break;
    case 'cursor_position':
      nextAction = { type: 'cursor_position' };
      break;
    case 'finish':
      nextAction = { type: 'finish' };
      break;
    default:
      nextAction = {
        type: 'error',
        message: `Unsupported computer action: ${action}`,
      };
  }

  return { action: nextAction, reasoning, toolId: toolMessage.id };
};