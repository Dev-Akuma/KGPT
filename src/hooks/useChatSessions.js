import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addMessage,
  createPersonaThread,
  deleteChat,
  subscribeToChats,
  subscribeToMessages,
} from '../services/chatService';
import { DEFAULT_AI_PERSONA } from '../content/aiPersonas';
import {
  addManualMemoryItem,
  buildUserProfileContext,
  clearUserMemory,
  EMPTY_MEMORY,
  removeMemoryItem,
  setMemoryLearningEnabled,
  subscribeToUserMemory,
} from '../services/userMemoryService';

export function useChatSessions(user) {
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState('');
  const [error, setError] = useState('');
  const [memory, setMemory] = useState(EMPTY_MEMORY);
  const [memoryLoading, setMemoryLoading] = useState(true);

  const activeChatIdRef = useRef(activeChatId);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  useEffect(() => {
    if (!user?.uid) {
      activeChatIdRef.current = null;
      setChats([]);
      setMessages([]);
      setActiveChatId(null);
      setChatsLoading(false);
      setMessagesLoading(false);
      setMemory(EMPTY_MEMORY);
      setMemoryLoading(false);
      return;
    }

    setChatsLoading(true);

    const unsubscribe = subscribeToChats(
      user.uid,
      (nextChats) => {
        setChats(nextChats);
        setChatsLoading(false);

        setActiveChatId((previous) => {
          if (previous && nextChats.some((chat) => chat.id === previous)) {
            return previous;
          }

          return nextChats.find((chat) => chat.personaKey === DEFAULT_AI_PERSONA.key)?.id || null;
        });
      },
      (snapshotError) => {
        setError(snapshotError.message || 'Failed to load chats.');
        setChatsLoading(false);
      },
    );

    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (!user?.uid) {
      setMemory(EMPTY_MEMORY);
      setMemoryLoading(false);
      return;
    }

    setMemoryLoading(true);

    const unsubscribe = subscribeToUserMemory(
      user.uid,
      (nextMemory) => {
        setMemory(nextMemory);
        setMemoryLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message || 'Failed to load profile memory.');
        setMemoryLoading(false);
      },
    );

    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (!user?.uid || !activeChatId) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    setMessagesLoading(true);

    const unsubscribe = subscribeToMessages(
      user.uid,
      activeChatId,
      (nextMessages) => {
        setMessages(nextMessages);
        setMessagesLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message || 'Failed to load messages.');
        setMessagesLoading(false);
      },
    );

    return unsubscribe;
  }, [user, activeChatId]);

  const selectChat = useCallback((chatId) => {
    activeChatIdRef.current = chatId;
    setActiveChatId(chatId);
    setMessages([]);
    setMessagesLoading(Boolean(chatId));
    setError('');
  }, []);

  const deleteChatSession = useCallback(
    async (chatId) => {
      if (!user?.uid || !chatId) {
        return;
      }

      setError('');

      const remainingChats = chats.filter((chat) => chat.id !== chatId);
      const fallbackChatId = remainingChats[0]?.id || null;

      if (activeChatIdRef.current === chatId) {
        activeChatIdRef.current = fallbackChatId;
        setMessages([]);
        setActiveChatId(fallbackChatId);
      }

      await deleteChat(user.uid, chatId);
    },
    [chats, user],
  );

  const sendMessage = useCallback(
    async (rawContent, persona) => {
      const content = rawContent.trim();
      if (!content || !user?.uid || sending) {
        return;
      }

      setError('');
      setSending(true);

      try {
        let chatId = activeChatIdRef.current;
        if (!chatId) {
          if (!persona?.key || !persona?.name) {
            throw new Error('Select an AI persona before starting a conversation.');
          }
          chatId = await createPersonaThread(persona.key, persona.name);
          activeChatIdRef.current = chatId;
          setActiveChatId(chatId);
        }

        await addMessage(user.uid, chatId, 'user', content);

        const userProfileContext = buildUserProfileContext(memory, content);

        // Build conversation history from recent messages (limit to last 20 for token savings)
        const recentHistory = messages
          .slice(-20)
          .map((msg) => ({
            role: msg.role === 'assistant' ? 'assistant' : 'user',
            content: msg.content,
          }));

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: content,
            history: recentHistory,
            userProfileContext,
          }),
        });

        if (!response.ok) {
          let errorData;
          try {
            errorData = await response.json();
          } catch {
            throw new Error(`Request failed with status ${response.status}`);
          }
          throw new Error(errorData.error || 'Request failed');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let fullText = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          
          // Keep the last partial line in the buffer
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('data:')) {
              const dataStr = trimmedLine.replace(/^data:\s*/, '').trim();
              if (!dataStr) continue;
              if (dataStr === '[DONE]') continue;

              let parsed;
              try {
                 parsed = JSON.parse(dataStr);
              } catch {
                 continue;
              }

              if (parsed.error) {
                 throw new Error(parsed.error);
              }
              if (parsed.chunk) {
                 fullText += parsed.chunk;
                 setStreamingMessage(fullText);
              }
            }
          }
        }

        await addMessage(user.uid, chatId, 'assistant', fullText || 'No response text returned.');
        setStreamingMessage('');
      } catch (requestError) {
        setStreamingMessage('');
        const fallbackMessage = `Error: ${requestError.message || 'Unknown error'}`;
        const chatId = activeChatIdRef.current;

        if (chatId && user?.uid) {
          await addMessage(user.uid, chatId, 'assistant', fallbackMessage);
        }

        setError(fallbackMessage);
      } finally {
        setSending(false);
      }
    },
    [user, sending, memory, messages],
  );

  return {
    chats,
    messages: streamingMessage 
      ? [...messages, { id: 'streaming-active', role: 'assistant', content: streamingMessage }]
      : messages,
    activeChatId,
    chatsLoading,
    messagesLoading,
    sending,
    error,
    memory,
    memoryLoading,
    selectChat,
    deleteChat: deleteChatSession,
    sendMessage,
    addManualMemoryItem: async (section, value) => {
      if (!user?.uid) {
        return;
      }

      await addManualMemoryItem(user.uid, section, value);
    },
    removeMemoryItem: async (section, value) => {
      if (!user?.uid) {
        return;
      }

      await removeMemoryItem(user.uid, section, value);
    },
    clearMemory: async () => {
      if (!user?.uid) {
        return;
      }

      await clearUserMemory(user.uid);
      setMemory((previous) => ({
        ...EMPTY_MEMORY,
        memoryEnabled: previous.memoryEnabled,
      }));
    },
    toggleMemoryLearning: async (enabled) => {
      if (!user?.uid) {
        return;
      }

      await setMemoryLearningEnabled(user.uid, enabled);
      setMemory((previous) => ({
        ...previous,
        memoryEnabled: enabled,
      }));
    },
  };
}
