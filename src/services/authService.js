import { supabase } from './supabase';

function toAppUser(user) {
  if (!user) {
    return null;
  }

  return {
    ...user,
    uid: user.id,
    displayName: user.user_metadata?.full_name || user.user_metadata?.name || '',
    photoURL: user.user_metadata?.avatar_url || '',
  };
}

export function toAuthErrorMessage(error) {
  const message = error?.message || '';
  const code = error?.code || '';

  if (code === 'invalid_credentials' || message.includes('Invalid login credentials')) {
    return 'Invalid email or password.';
  }

  if (code === 'user_already_exists' || message.includes('already registered')) {
    return 'This email is already registered. Try signing in instead.';
  }

  if (message.includes('Email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }

  if (message.includes('provider is not enabled') || message.includes('Unsupported provider')) {
    return 'This sign-in provider is not enabled in Supabase Authentication settings.';
  }

  if (message) {
    return message;
  }

  return 'Authentication failed. Please try again.';
}

export function subscribeToAuth(callback) {
  let active = true;

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) {
      callback(toAppUser(session?.user));
    }
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}

export async function loginWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function loginWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    throw error;
  }

  return toAppUser(data.user);
}

export async function registerWithEmail(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin,
    },
  });

  if (error) {
    throw error;
  }

  return {
    user: toAppUser(data.user),
    requiresEmailConfirmation: !data.session,
  };
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}

export async function deleteCurrentUserAccount() {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw sessionError;
  }

  if (!session?.access_token) {
    throw new Error('No authenticated user found.');
  }

  const response = await fetch('/api/account/delete', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Unable to delete account.');
  }

  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    throw error;
  }
}
