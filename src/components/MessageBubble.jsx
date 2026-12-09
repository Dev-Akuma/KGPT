import { memo, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import KGPTLogo from './KGPTLogo';

const MARKDOWN_PLUGINS = [remarkGfm, remarkBreaks];

const MessageBubble = ({
  role,
  content,
  timestamp,
  onTypingProgress,
  assistantName = 'Kittu',
}) => {
  const isAssistant = role === 'assistant';
  const messageDate = timestamp ? new Date(timestamp) : null;
  const timeLabel = messageDate && !Number.isNaN(messageDate.getTime())
    ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(messageDate)
    : '';

  // Trigger scroll update when content length changes (during streaming)
  useEffect(() => {
    if (isAssistant && onTypingProgress) {
      onTypingProgress();
    }
  }, [content, isAssistant, onTypingProgress]);

  return (
    <div className={`message-row ${role}`}>
      {isAssistant ? (
        <>
          <div className="message-avatar" aria-hidden="true">
            <KGPTLogo className="brand-mark" alt="" />
          </div>
          <article className="assistant-message" aria-label={`${assistantName} response`}>
            <ReactMarkdown remarkPlugins={MARKDOWN_PLUGINS}>{content || ''}</ReactMarkdown>
            {timeLabel ? <time className="message-time" dateTime={messageDate.toISOString()}>{timeLabel}</time> : null}
          </article>
        </>
      ) : (
        <div className={`message-bubble ${role}`}>
          <span>{content}</span>
          {timeLabel ? (
            <span className="message-meta">
              <time className="message-time" dateTime={messageDate.toISOString()}>{timeLabel}</time>
              <span className="message-receipt" aria-label="Read" title="Read">
                <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true">
                  <path d="m1 6 3.2 3.2L10 3.4M6 6l3.2 3.2L15 3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default memo(MessageBubble);
