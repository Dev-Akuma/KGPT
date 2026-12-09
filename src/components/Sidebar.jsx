import { memo, useMemo, useState } from 'react';
import { AI_PERSONAS } from '../content/aiPersonas';
import KGPTLogo from './KGPTLogo';

const Sidebar = ({
  isOpen,
  onClose,
  conversations,
  chatsLoading,
  activeConversationId,
  activePersonaKey,
  isAuthenticated,
  onSelectConversation,
  onSelectPersona,
  onDeleteConversation,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionError, setActionError] = useState('');
  const query = searchTerm.trim().toLowerCase();
  const personaKeys = useMemo(() => new Set(AI_PERSONAS.map((persona) => persona.key)), []);
  const previousThreads = conversations.filter(
    (conversation) =>
      (!conversation.personaKey || !personaKeys.has(conversation.personaKey)) &&
      (!query || conversation.title.toLowerCase().includes(query)),
  );
  const visiblePersonas = AI_PERSONAS.filter((persona) =>
    `${persona.name} ${persona.subtitle}`.toLowerCase().includes(query),
  );

  const runDelete = async (conversationId) => {
    setActionError('');
    try {
      await onDeleteConversation(conversationId);
    } catch (error) {
      setActionError(error.message || 'Unable to delete this thread. Please try again.');
    }
  };

  return (
    <aside id="kgpt-sidebar" className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      {isOpen ? (
        <>
          <div className="sidebar-header">
            <KGPTLogo className="brand-mark brand-mark-sidebar" />
            <div className="sidebar-title">Compass</div>
            <button className="sidebar-close" onClick={onClose} aria-label="Close sidebar">
              ×
            </button>
          </div>

          <label className="sidebar-search">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search AI personas"
              aria-label="Search AI personas and previous threads"
            />
          </label>

          <section className="sidebar-people" aria-labelledby="sidebar-personas-heading">
            <h2 className="sidebar-section-heading" id="sidebar-personas-heading">
              AI companions
            </h2>
            <div className="history-list people-list" role="list" aria-label="AI persona threads">
              {visiblePersonas.length === 0 ? (
                <div className="sidebar-status">No AI companions match your search.</div>
              ) : null}
              {visiblePersonas.map((persona) => {
                return (
                  <div className="history-row" role="listitem" key={persona.key}>
                    <button
                      className={`persona-item ${
                        persona.key === activePersonaKey ? 'active' : ''
                      }`}
                      type="button"
                      onClick={() => onSelectPersona(persona.key)}
                      title={`Open ${persona.name}'s conversation`}
                    >
                      <span className="persona-avatar" aria-hidden="true">
                        {persona.avatar === 'compass' ? (
                          <KGPTLogo className="brand-mark brand-mark-plain" alt="" />
                        ) : (
                          <span>{persona.name.slice(0, 1).toUpperCase()}</span>
                        )}
                      </span>
                      <span className="persona-copy">
                        <span className="persona-name">{persona.name}</span>
                        <span className="persona-status">{persona.status}</span>
                      </span>
                      <span className="persona-online" aria-label="Online" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {isAuthenticated && previousThreads.length > 0 ? (
            <section className="sidebar-conversations" aria-labelledby="sidebar-previous-heading">
              <h2 className="sidebar-section-heading" id="sidebar-previous-heading">
                Previous threads
              </h2>
              <div className="history-list" role="list" aria-label="Previous saved threads">
                {previousThreads.map((conversation) => (
                  <div className="history-row" role="listitem" key={conversation.id}>
                    <button
                      className={`history-item ${
                        conversation.id === activeConversationId ? 'active' : ''
                      }`}
                      type="button"
                      onClick={() => onSelectConversation(conversation.id)}
                      title={conversation.title}
                    >
                      <span className="history-item-title">
                        {conversation.title === 'New Chat' ? 'Untitled thread' : conversation.title}
                      </span>
                    </button>
                    <button
                      className="history-delete-btn"
                      type="button"
                      aria-label={`Delete thread ${conversation.title}`}
                      title="Delete thread"
                      onClick={() => {
                        if (window.confirm('Delete this previous thread? This cannot be undone.')) {
                          runDelete(conversation.id);
                        }
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="m19 6-1 14H6L5 6" />
                        <path d="M10 11v5M14 11v5" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {chatsLoading ? <div className="sidebar-status">Loading conversations...</div> : null}
          {actionError ? <p className="sidebar-action-error" role="alert">{actionError}</p> : null}
          {!isAuthenticated ? (
            <p className="sidebar-status">Sign in to save your persona conversations.</p>
          ) : null}
        </>
      ) : null}
    </aside>
  );
};

export default memo(Sidebar);
