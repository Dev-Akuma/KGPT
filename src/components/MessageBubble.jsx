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
          <article className="assistant-message" aria-label="Kittu response">
            <ReactMarkdown remarkPlugins={MARKDOWN_PLUGINS}>{content || ''}</ReactMarkdown>
            {timeLabel ? <time className="message-time" dateTime={messageDate.toISOString()}>{timeLabel}</time> : null}
          </article>
        </>
      ) : (
        <div className={`message-bubble ${role}`}>
          <span>{content}</span>
          {timeLabel ? <time className="message-time" dateTime={messageDate.toISOString()}>{timeLabel}</time> : null}
        </div>
      )}
    </div>
  );
};

export default memo(MessageBubble);
