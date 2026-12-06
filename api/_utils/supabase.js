import { createClient } from '@supabase/supabase-js';

function getSupabaseUrl() {
  const url = globalThis.process?.env?.SUPABASE_URL;
  if (!url) {
    throw new Error('Missing SUPABASE_URL');
  }
  return url;
}

function getPublishableKey() {
  const key = globalThis.process?.env?.SUPABASE_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error('Missing SUPABASE_PUBLISHABLE_KEY');
  }
  return key;
}

export function createSupabaseAdminClient() {
  const secretKey = globalThis.process?.env?.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('Missing SUPABASE_SECRET_KEY');
  }

  return createClient(getSupabaseUrl(), secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function authenticateSupabaseRequest(req) {
  const authorization = req.headers?.authorization || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return null;
  }

  const client = createClient(getSupabaseUrl(), getPublishableKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  const { data, error } = await client.auth.getUser(token);

  if (error || !data.user) {
    return null;
  }

  return data.user;
}
