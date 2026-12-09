import { supabase } from './supabase';

function getChatSchemaError(error) {
  const message = error?.message || '';
  if (/persona_key|create_persona_thread/i.test(message)) {
    return new Error(
      'Persona threads are not enabled in the database yet. Apply supabase/migrations/20261210000100_ai_persona_threads.sql in your Supabase project.',
    );
  }

  return error;
}

function toConversation(row) {
  return {
    id: row.id,
    title: row.title,
    personaKey: row.persona_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessage(row) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    timestamp: row.created_at,
    generationStatus: row.generation_status,
  };
}

async function loadChats(userId) {
  const { data, error } = await supabase
    .from('conversations')
    .select('id, title, persona_key, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) {
    throw getChatSchemaError(error);
  }

  return data.map(toConversation);
}

async function loadMessages(userId, chatId) {
  const { data, error } = await supabase
    .from('messages')
    .select('id, role, content, created_at, generation_status')
    .eq('user_id', userId)
    .eq('conversation_id', chatId)
    .order('created_at', { ascending: true });

  if (error) {
    throw error;
  }

  return data.map(toMessage);
}

export async function createPersonaThread(personaKey, personaName) {
  const { data, error } = await supabase.rpc('create_persona_thread', {
    requested_persona_key: personaKey,
    requested_persona_name: personaName,
  });

  if (error) {
    throw getChatSchemaError(error);
  }

  if (typeof data !== 'string' || !data) {
    throw new Error('Unable to open the persona thread.');
  }

  return data;
}

export function subscribeToChats(userId, onData, onError) {
  let active = true;
  let refreshQueued = false;
  let refreshRequested = false;

  const refresh = async () => {
    if (!active) {
      return;
    }
    if (refreshQueued) {
      refreshRequested = true;
      return;
    }

    refreshQueued = true;
    try {
      const chats = await loadChats(userId);
      if (active) {
        onData(chats);
      }
    } catch (error) {
      if (active) {
        onError(error);
      }
    } finally {
      refreshQueued = false;
      if (refreshRequested && active) {
        refreshRequested = false;
        refresh();
      }
    }
  };

  const channel = supabase
    .channel(`conversations:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'conversations', filter: `user_id=eq.${userId}` },
      refresh,
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `user_id=eq.${userId}` },
      refresh,
    )
    .subscribe((status, error) => {
      if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
        onError(error || new Error(`Conversation updates failed: ${status}`));
      }
    });

  refresh();

  return () => {
    active = false;
    supabase.removeChannel(channel);
  };
}

export function subscribeToMessages(userId, chatId, onData, onError) {
  let active = true;
  let refreshQueued = false;
  let refreshRequested = false;

  const refresh = async () => {
    if (!active) {
      return;
    }
    if (refreshQueued) {
      refreshRequested = true;
      return;
    }

    refreshQueued = true;
    try {
      const messages = await loadMessages(userId, chatId);
      if (active) {
        onData(messages);
      }
    } catch (error) {
      if (active) {
        onError(error);
      }
    } finally {
      refreshQueued = false;
      if (refreshRequested && active) {
        refreshRequested = false;
        refresh();
      }
    }
  };

  const channel = supabase
    .channel(`messages:${userId}:${chatId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${chatId}`,
      },
      refresh,
    )
    .subscribe((status, error) => {
      if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
        onError(error || new Error(`Message updates failed: ${status}`));
      }
    });

  refresh();

  return () => {
    active = false;
    supabase.removeChannel(channel);
  };
}

export async function addMessage(userId, chatId, role, content) {
  const { error } = await supabase.from('messages').insert({
    user_id: userId,
    conversation_id: chatId,
    role,
    content,
    generation_status: 'complete',
  });

  if (error) {
    throw error;
  }
}

export async function deleteChat(userId, chatId) {
  const { error } = await supabase
    .from('conversations')
    .delete()
    .eq('id', chatId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}
