import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

// Rest of anthropic.ts content...
dotenv.config();

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com',
});
