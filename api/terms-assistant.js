import { generateText } from 'ai';
import {
  createOpenRouter,
  hasOpenRouterApiKey,
  OPENROUTER_CHAT_MODEL,
} from './_utils/openrouter.js';
import { TERMS_DOCUMENT } from '../src/content/termsContent.js';

function normalizeBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }

  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }

  return {};
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!hasOpenRouterApiKey()) {
    return res.status(500).json({ error: 'Missing OPENROUTER_API_KEY' });
  }

  const { question } = normalizeBody(req);
  const normalizedQuestion = typeof question === 'string' ? question.trim() : '';

  if (!normalizedQuestion || normalizedQuestion.length > 1000) {
    return res.status(400).json({
      error: 'Enter a question of 1 to 1000 characters.',
    });
  }

  try {
    const { text } = await generateText({
      model: createOpenRouter().chat(OPENROUTER_CHAT_MODEL),
      system: `You answer questions only about the following Terms and Privacy Notice. Use plain, concise language and cite the relevant section by name when helpful. Do not invent commitments or legal interpretations. If the notice does not answer something, say that clearly. The notice is the source of truth:\n\n${TERMS_DOCUMENT}`,
      prompt: normalizedQuestion,
    });

    return res.status(200).json({ answer: text });
  } catch (error) {
    console.error('Terms assistant request failed:', error);
    return res.status(500).json({ error: 'Unable to answer right now. Please try again.' });
  }
}
