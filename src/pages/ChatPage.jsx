import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatTopbar from '../components/ChatTopbar';
import ChatInput from '../components/ChatInput';
import ChatWindow from '../components/ChatWindow';
import UtilityPanel from '../components/UtilityPanel';
import { AI_PERSONAS, DEFAULT_AI_PERSONA } from '../content/aiPersonas';
import { useChatSessions } from '../hooks/useChatSessions';
import { deleteCurrentUserAccount, logout, toAuthErrorMessage } from '../services/authService';
import { useGuestChat } from '../hooks/useGuestChat';

const DESKTOP_BREAKPOINT = 1024;
const THEME_STORAGE_KEY = 'kgpt:theme';
const NICKNAME_STORAGE_KEY = 'kgpt:nickname';

const ChatPage = ({ user, onOpenLogin }) => {
  const isAuthenticated = Boolean(user?.uid);
  const {
    chats,
    messages,
    activeChatId,
    chatsLoading,
    messagesLoading,
    sending,
    error,
    selectChat,
    deleteChat,
    sendMessage,
  } = useChatSessions(user);
  const guestChat = useGuestChat();

  const [input, setInput] = useState('');
  const [activeUtilityPanel, setActiveUtilityPanel] = useState(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState('');
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') {
      return 'light';
    }

    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  });
  const [nickname, setNickname] = useState(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem(NICKNAME_STORAGE_KEY) || '' : '',
  );
  const [activePersonaKey, setActivePersonaKey] = useState(DEFAULT_AI_PERSONA.key);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= DESKTOP_BREAKPOINT : true,
  );
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= DESKTOP_BREAKPOINT : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const mediaQuery = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT}px)`);
    const syncLayout = (event) => {
      const desktop = event.matches;
      setIsDesktopViewport(desktop);

      // Keep sidebar pinned open on desktop, collapsible on smaller screens.
      if (desktop) {
        setIsSidebarOpen(true);
      }
    };

    syncLayout(mediaQuery);
    mediaQuery.addEventListener('change', syncLayout);
    return () => mediaQuery.removeEventListener('change', syncLayout);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  }, [theme]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
    }
  }, [nickname]);

  const isLoading = isAuthenticated ? sending : guestChat.loading;
  const currentMessages = isAuthenticated ? messages : guestChat.messages;
  const currentChats = isAuthenticated ? chats : [];
  const currentChatsLoading = isAuthenticated ? chatsLoading : false;
  const currentActiveChatId = isAuthenticated ? activeChatId : null;
  const currentMessagesLoading = isAuthenticated ? messagesLoading : false;
  const currentError = isAuthenticated ? error : '';
  const activePersona = AI_PERSONAS.find((persona) => persona.key === activePersonaKey) || DEFAULT_AI_PERSONA;

  const handleSend = async () => {
    if (!input.trim()) {
      return;
    }

    const content = input;
    setInput('');

    if (isAuthenticated) {
      if (sending) {
        return;
      }
      await sendMessage(content, activePersona);
      return;
    }

    await guestChat.sendMessage(content);
  };

  const handleSelectPersona = useCallback(
    (personaKey) => {
      const persona = AI_PERSONAS.find((item) => item.key === personaKey);
      if (!persona) {
        return;
      }

      setActivePersonaKey(persona.key);
      if (isAuthenticated) {
        const existingThread = chats.find((chat) => chat.personaKey === persona.key);
        if (existingThread) {
          selectChat(existingThread.id);
        } else {
          selectChat(null);
        }
      } else if (activePersonaKey !== persona.key) {
        guestChat.resetChat();
      }

      if (!isDesktopViewport) {
        setIsSidebarOpen(false);
      }
    },
    [activePersonaKey, chats, guestChat, isAuthenticated, isDesktopViewport, selectChat],
  );

  const handleSelectConversation = useCallback(
    (chatId) => {
      selectChat(chatId);
      setActivePersonaKey(DEFAULT_AI_PERSONA.key);
      if (!isDesktopViewport) {
        setIsSidebarOpen(false);
      }
    },
    [isDesktopViewport, selectChat],
  );

  const handleDeleteConversation = useCallback(
    async (chatId) => {
      await deleteChat(chatId);
    },
    [deleteChat],
  );

  const closeSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const openUtilityPanel = useCallback((panelKey) => {
    setDeleteAccountError('');
    setActiveUtilityPanel(panelKey);
  }, []);

  const closeUtilityPanel = useCallback(() => {
    setDeleteAccountError('');
    setActiveUtilityPanel(null);
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    if (!isAuthenticated || deletingAccount) {
      return;
    }

    const confirmed = window.confirm(
      'Delete your account permanently? This will remove all chats and profile memory and cannot be undone.',
    );

    if (!confirmed) {
      return;
    }

    const typedConfirmation = window.prompt('Type DELETE to confirm account deletion.');

    if (typedConfirmation !== 'DELETE') {
      setDeleteAccountError('Deletion cancelled. Please type DELETE exactly to confirm.');
      return;
    }

    setDeleteAccountError('');
    setDeletingAccount(true);

    try {
      await deleteCurrentUserAccount();
      setActiveUtilityPanel(null);
    } catch (deleteError) {
      setDeleteAccountError(
        toAuthErrorMessage(deleteError) || 'Unable to delete account. Please try again.',
      );
    } finally {
      setDeletingAccount(false);
    }
  }, [deletingAccount, isAuthenticated]);

  return (
    <div className={`app-shell theme-${theme} ${isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'}`}>
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={closeSidebar}
        conversations={currentChats}
        chatsLoading={currentChatsLoading}
        activeConversationId={currentActiveChatId}
        activePersonaKey={activePersonaKey}
        isAuthenticated={isAuthenticated}
        onSelectConversation={handleSelectConversation}
        onSelectPersona={handleSelectPersona}
        onDeleteConversation={handleDeleteConversation}
      />

      <div
        className={`sidebar-overlay ${isSidebarOpen && !isDesktopViewport ? 'show' : ''}`}
        onClick={closeSidebar}
        role="button"
        tabIndex={0}
        aria-label="Close sidebar overlay"
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            closeSidebar();
          }
        }}
      />

      <main className="main-panel">
        <ChatTopbar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={toggleSidebar}
          persona={activePersona}
          user={user}
          isAuthenticated={isAuthenticated}
          onOpenLogin={onOpenLogin}
          onOpenSettings={() => openUtilityPanel('settings')}
          onLogout={logout}
        />

        <div className={`chat-layout ${currentMessages.length === 0 ? 'is-empty' : ''}`}>
          <ChatWindow
            messages={currentMessages}
            loading={isLoading}
            messagesLoading={currentMessagesLoading}
            activeChatId={currentActiveChatId}
            persona={activePersona}
            personaName={activePersona.name}
            error={currentError}
          />
          <ChatInput
            value={input}
            onChange={setInput}
            onSend={handleSend}
            loading={isLoading}
            disabled={currentMessagesLoading}
          />
        </div>
      </main>

      {activeUtilityPanel === 'settings' ? (
        <UtilityPanel
          panelKey={activeUtilityPanel}
          onClose={closeUtilityPanel}
          onDeleteAccount={handleDeleteAccount}
          deletingAccount={deletingAccount}
          deleteAccountError={deleteAccountError}
          isAuthenticated={isAuthenticated}
          theme={theme}
          onThemeChange={setTheme}
          nickname={nickname}
          onNicknameChange={setNickname}
        />
      ) : null}
    </div>
  );
};

export default ChatPage;
