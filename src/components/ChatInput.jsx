import { useEffect, useRef } from 'react';

const ChatInput = ({ value, onChange, onSend, loading, disabled = false, hint }) => {
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!textareaRef.current) {
      return;
    }

    textareaRef.current.style.height = '0px';
    const nextHeight = Math.min(textareaRef.current.scrollHeight, 180);
    textareaRef.current.style.height = `${nextHeight}px`;
  }, [value]);

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onSend();
    }
  };

  return (
    <form
      className="input-shell"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <div className="input-container">
        <div className="input-main">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            className="chat-textarea"
            placeholder="Message..."
            aria-label="Write a message"
            disabled={loading || disabled}
          />
        </div>

        <div className="input-actions">
          <button
            className="input-icon-btn send-btn"
            type="submit"
            disabled={loading || disabled || !value.trim()}
            aria-label="Send message"
          >
            <svg
              className="send-icon"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M5 12h13M13 6l6 6-6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
      <p className="input-hint">
        {hint || 'Enter to send · Shift + Enter for a new line'}
      </p>
    </form>
  );
};

export default ChatInput;
