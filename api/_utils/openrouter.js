import process from 'node:process';
import { createOpenAI } from '@ai-sdk/openai';

export const OPENROUTER_CHAT_MODEL = 'openrouter/free';
export const OPENROUTER_EMBEDDING_MODEL = 'nvidia/nemotron-3.5-embed-8b:free';

export function hasOpenRouterApiKey() {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export function createOpenRouter() {
  return createOpenAI({
    apiKey: process.env.OPENROUTER_API_KEY,
    baseURL: 'https://openrouter.ai/api/v1',
    headers: {
      'X-OpenRouter-Title': 'KGPT',
    },
  });
}

export async function embedTexts(texts) {
  const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENROUTER_EMBEDDING_MODEL,
      input: texts,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    const message = typeof data?.error === 'string'
      ? data.error
      : data?.error?.message || 'Embedding request failed';
    throw new Error(message);
  }

  const embeddings = (Array.isArray(data.data) ? data.data : [])
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);

  if (
    embeddings.length !== texts.length
    || embeddings.some((embedding) => (
      !Array.isArray(embedding)
      || embedding.length === 0
      || !embedding.every(Number.isFinite)
    ))
  ) {
    throw new Error('OpenRouter returned an invalid embedding response.');
  }

  return embeddings;
}
