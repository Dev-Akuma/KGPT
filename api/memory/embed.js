import {
  embedTexts as createEmbeddings,
  hasOpenRouterApiKey,
  OPENROUTER_EMBEDDING_MODEL,
} from '../_utils/openrouter.js';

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

  const { texts } = normalizeBody(req);

  // Accept a single string or an array of strings
  const inputTexts = Array.isArray(texts)
    ? texts.map((t) => `${t || ''}`.trim()).filter(Boolean)
    : typeof texts === 'string' && texts.trim()
      ? [texts.trim()]
      : [];

  if (!inputTexts.length) {
    return res.status(400).json({ error: 'A non-empty "texts" string or array is required.' });
  }

  try {
    const embeddings = await createEmbeddings(inputTexts);
    return res.status(200).json({
      embeddings,
      model: OPENROUTER_EMBEDDING_MODEL,
    });
  } catch (error) {
    const message = error?.message || 'Unknown embedding error';
    return res.status(500).json({ error: `Embedding failed: ${message}` });
  }
}
