import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatTopbar from '../components/ChatTopbar';
import ChatInput from '../components/ChatInput';
import ChatWindow from '../components/ChatWindow';
import UserProfilePanel from '../components/UserProfilePanel';
import UtilityPanel from '../components/UtilityPanel';

import { useChatSessions } from '../hooks/useChatSessions';
import { deleteCurrentUserAccount, logout, toAuthErrorMessage } from '../services/authService';
import { useGuestChat } from '../hooks/useGuestChat';

const DESKTOP_BREAKPOINT = 1024;
const DAILY_WISDOM_LAST_DATE_KEY = 'kgpt:daily-wisdom-last-date';
const DAILY_WISDOM_SESSION_DATE_KEY = 'kgpt:daily-wisdom-session-date';
const SESSION_GREETING_KEY = 'kgpt:session-greeting-shown';
const THEME_STORAGE_KEY = 'kgpt:theme';
const NICKNAME_STORAGE_KEY = 'kgpt:nickname';

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}



function toDisplayName(user, nickname = '') {
  const savedNickname = `${nickname || ''}`.trim();
  if (savedNickname) {
    return savedNickname;
  }

  const displayName = `${user?.displayName || ''}`.trim();
  if (displayName) {
    return displayName.split(/\s+/)[0];
  }

  const email = `${user?.email || ''}`.trim();
  if (!email) {
    return '';
  }

  const localPart = email.split('@')[0] || '';
  return localPart ? localPart.charAt(0).toUpperCase() + localPart.slice(1) : '';
}

function hasMemorySignals(memory) {
  if (!memory) {
    return false;
  }

  return [
    memory.concerns?.length,
    memory.goals?.length,
    memory.insights?.length,
    memory.traits?.length,
    memory.archetypes?.length,
  ].some(Boolean);
}

function buildSessionGreeting(memory, user, nickname = '') {
  const name = toDisplayName(user, nickname);
  const title = name ? `Welcome back, ${name}.` : 'Welcome back.';

  if (!hasMemorySignals(memory)) {
    return {
      title,
      context: 'I am glad you are here again. We can continue from where you left off or begin fresh today.',
      prompt: 'Would you like to continue a previous thread or explore what is present for you right now?',
    };
  }

  const concern = memory.concerns?.[0];
  const goal = memory.goals?.[0];
  const insight = memory.insights?.[0];

  const context = concern
    ? `Last time you mentioned ${concern}.`
    : goal
      ? `You have been working toward ${goal}.`
      : insight
        ? `Last time you shared that ${insight}.`
        : 'I still remember the themes we explored together recently.';

  const prompt = concern
    ? 'Would you like to continue that conversation?'
    : goal
      ? 'Would you like to continue building on that today?'
      : 'Would you like to continue from that point today?';

  return { title, context, prompt };
}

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
    memory,
    memoryLoading,
    createNewChat,
    selectChat,
    deleteChat,
    sendMessage,
    addManualMemoryItem,
    removeMemoryItem,
    clearMemory,
    toggleMemoryLearning,
  } = useChatSessions(user);
  const guestChat = useGuestChat();

  const [input, setInput] = useState('');
  const [activeUtilityPanel, setActiveUtilityPanel] = useState(null);
  const [showDailyWisdom, setShowDailyWisdom] = useState(false);
  const [sessionGreeting, setSessionGreeting] = useState(null);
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
    if (typeof window === 'undefined' || !isAuthenticated || memoryLoading) {
      return;
    }

    const hasShownGreeting = window.sessionStorage.getItem(SESSION_GREETING_KEY) === '1';
    if (hasShownGreeting) {
      return;
    }

    setSessionGreeting(buildSessionGreeting(memory, user, nickname));
    window.sessionStorage.setItem(SESSION_GREETING_KEY, '1');
  }, [isAuthenticated, memory, memoryLoading, nickname, user]);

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

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const today = getTodayKey();
    const sessionDate = window.sessionStorage.getItem(DAILY_WISDOM_SESSION_DATE_KEY);
    const lastShownDate = window.localStorage.getItem(DAILY_WISDOM_LAST_DATE_KEY);

    if (sessionDate === today || lastShownDate === today) {
      setShowDailyWisdom(false);
      return;
    }

    setShowDailyWisdom(true);
    window.localStorage.setItem(DAILY_WISDOM_LAST_DATE_KEY, today);
    window.sessionStorage.setItem(DAILY_WISDOM_SESSION_DATE_KEY, today);
  }, []);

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
      await sendMessage(content);
      return;
    }

    await guestChat.sendMessage(content);
  };

  const handleStarterSelect = useCallback(
    async (starter) => {
      if (!starter || sending || guestChat.loading) {
        return;
      }

      if (isAuthenticated) {
        await sendMessage(starter);
        return;
      }

      await guestChat.sendMessage(starter);
    },
    [guestChat, isAuthenticated, sendMessage, sending],
  );

  const isLoading = isAuthenticated ? sending : guestChat.loading;
  const currentMessages = isAuthenticated ? messages : guestChat.messages;
  const currentChats = isAuthenticated ? chats : [];
  const currentChatsLoading = isAuthenticated ? chatsLoading : false;
  const currentActiveChatId = isAuthenticated ? activeChatId : null;
  const currentMessagesLoading = isAuthenticated ? messagesLoading : false;
  const currentError = isAuthenticated ? error : '';

  const handleSelectPersona = useCallback(async () => {
    if (isAuthenticated) {
      if (!sending && currentMessages.length > 0) {
        await createNewChat();
      }
    } else if (!guestChat.loading && guestChat.messages.length > 0) {
      guestChat.resetChat();
    }

    if (!isDesktopViewport) {
      setIsSidebarOpen(false);
    }
  }, [
    createNewChat,
    currentMessages.length,
    guestChat,
    isAuthenticated,
    isDesktopViewport,
    sending,
  ]);

  const handleSelectConversation = useCallback(
    (chatId) => {
      selectChat(chatId);
      if (!isDesktopViewport) {
        setIsSidebarOpen(false);
      }
    },
    [isDesktopViewport, selectChat],
  );

  const handleDismissDailyWisdom = useCallback(() => {
    setShowDailyWisdom(false);
  }, []);

  useEffect(() => {
    if (currentMessages.length > 0 && sessionGreeting) {
      setSessionGreeting(null);
    }
  }, [currentMessages.length, sessionGreeting]);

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
        onToggleSidebar={toggleSidebar}
        onClose={closeSidebar}
        conversations={currentChats}
        chatsLoading={currentChatsLoading}
        activeConversationId={currentActiveChatId}
        isAuthenticated={isAuthenticated}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onSelectPersona={handleSelectPersona}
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
          user={user}
          isAuthenticated={isAuthenticated}
          onOpenLogin={onOpenLogin}
          onOpenSettings={() => openUtilityPanel('settings')}
          onOpenPersonalization={() => openUtilityPanel('personalization')}
          onLogout={logout}
        />

        {!isAuthenticated ? (
          <div className="chat-guest-banner">
            Guest conversation · Messages aren’t saved after you leave.
          </div>
        ) : null}

        {currentError ? <div className="chat-error-banner">{currentError}</div> : null}

        <div className={`chat-layout ${currentMessages.length === 0 ? 'is-empty' : ''}`}>
          <ChatWindow
            messages={currentMessages}
            loading={isLoading}
            messagesLoading={currentMessagesLoading}
            activeChatId={currentActiveChatId}
            onStarterSelect={handleStarterSelect}
            starterDisabled={isLoading}
            showDailyWisdom={isAuthenticated && showDailyWisdom}
            onDismissDailyWisdom={handleDismissDailyWisdom}
            sessionGreeting={
              currentMessages.length === 0 && sessionGreeting
                ? buildSessionGreeting(memory, user, nickname)
                : null
            }
            userName={toDisplayName(user, nickname)}
          />
          <ChatInput
            value={input}
            onChange={setInput}
            onSend={handleSend}
            loading={isLoading}
          />
        </div>
      </main>

      {isAuthenticated && activeUtilityPanel === 'personalization' ? (
        <UserProfilePanel
          isOpen
          onClose={closeUtilityPanel}
          title="Personalization"
          memory={memory}
          memoryLoading={memoryLoading}
          onAddItem={addManualMemoryItem}
          onRemoveItem={removeMemoryItem}
          onToggleMemoryLearning={toggleMemoryLearning}
          onClearMemory={clearMemory}
        />
      ) : null}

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
