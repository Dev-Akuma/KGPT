import { useCallback, useEffect, useRef, useState } from 'react';
import MessageBubble from './MessageBubble';
import KGPTLogo from './KGPTLogo';

const BOTTOM_THRESHOLD = 120;

function getMessageDate(message) {
	const date = message.timestamp ? new Date(message.timestamp) : new Date();
	return Number.isNaN(date.getTime()) ? new Date() : date;
}

function getDayKey(date) {
	return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function getDayLabel(date) {
	const today = new Date();
	if (getDayKey(date) === getDayKey(today)) {
		return 'Today';
	}

	const yesterday = new Date(today);
	yesterday.setDate(today.getDate() - 1);
	if (getDayKey(date) === getDayKey(yesterday)) {
		return 'Yesterday';
	}

	return new Intl.DateTimeFormat(undefined, {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		...(date.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
	}).format(date);
}

function groupMessagesByDay(messages) {
	return messages.reduce((groups, message, index) => {
		const date = getMessageDate(message);
		const key = getDayKey(date);
		let group = groups[groups.length - 1];

		if (!group || group.key !== key) {
			group = { key, date, label: getDayLabel(date), messages: [] };
			groups.push(group);
		}

		group.messages.push({ message, index });
		return groups;
	}, []);
}

function getDailySummary(group) {
	const userMessages = group.messages
		.map(({ message }) => message)
		.filter((message) => message.role === 'user' && message.content?.trim());
	const topics = [...new Set(userMessages.map(({ content }) => content.trim().replace(/\s+/g, ' ')))];

	if (topics.length === 0) {
		return 'No messages from you were recorded for this day.';
	}

	const excerpts = topics.slice(0, 2).map((topic) =>
		topic.length > 110 ? `${topic.slice(0, 107).trimEnd()}…` : topic,
	);
	const remainingCount = topics.length - excerpts.length;
	return `You shared: ${excerpts.join(' · ')}${remainingCount > 0 ? ` · and ${remainingCount} more topic${remainingCount === 1 ? '' : 's'}` : ''}`;
}

const ChatWindow = ({
	messages,
	loading,
	messagesLoading,
	activeChatId,
	persona,
	personaName = 'Kittu',
	error = '',
}) => {
	const containerRef = useRef(null);
	const endRef = useRef(null);
	const shouldAutoScrollRef = useRef(true);
	const [typingTick, setTypingTick] = useState(0);
	const chatScopeKey = activeChatId || 'guest';

	const getMessageKey = useCallback(
		(message, index) => message.id || `${chatScopeKey}-${index}-${message.role}-${message.content?.length || 0}`,
		[chatScopeKey],
	);

	const handleTypingProgress = useCallback(() => {
		setTypingTick((prev) => prev + 1);
	}, []);
	const messageGroups = groupMessagesByDay(messages);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) {
			return;
		}

		const onScroll = () => {
			const distanceFromBottom =
				container.scrollHeight - container.scrollTop - container.clientHeight;
			shouldAutoScrollRef.current = distanceFromBottom < BOTTOM_THRESHOLD;
		};

		onScroll();
		container.addEventListener('scroll', onScroll, { passive: true });
		return () => container.removeEventListener('scroll', onScroll);
	}, []);

	useEffect(() => {
		if (messagesLoading) {
			return;
		}

		if (!shouldAutoScrollRef.current) {
			return;
		}

		const rafId = requestAnimationFrame(() => {
			endRef.current?.scrollIntoView({
				behavior: typingTick > 0 ? 'auto' : 'smooth',
				block: 'end',
			});
		});

		return () => cancelAnimationFrame(rafId);
	}, [messages, loading, typingTick, messagesLoading]);

	return (
		<section ref={containerRef} className="chat-window" aria-live="polite">
			{messagesLoading ? (
				<div className="messenger-empty-state" role="status">
					<p>Loading conversation…</p>
				</div>
			) : messages.length === 0 ? (
				<div className="messenger-empty-state">
					<div className="messenger-empty-avatar" aria-hidden="true">
						{persona?.avatar === 'compass' ? (
							<KGPTLogo className="brand-mark brand-mark-plain" alt="" />
						) : (
							<span>{personaName.slice(0, 1).toUpperCase()}</span>
						)}
					</div>
					<p>This is the beginning of your conversation with {personaName}.</p>
				</div>
			) : (
				<div className="message-list">
					{messageGroups.map((group) => (
						<div className="conversation-day-group" key={group.key}>
							<div className="conversation-day-divider">
								<time dateTime={group.date.toISOString()}>{group.label}</time>
							</div>
							{group.key !== getDayKey(new Date()) ? (
								<div className="day-summary">
									<span className="day-summary-label">Day summary</span>
									<p>{getDailySummary(group)}</p>
								</div>
							) : null}
							{group.messages.map(({ message, index }) => (
								<MessageBubble
									key={getMessageKey(message, index)}
									role={message.role}
									content={message.content}
									timestamp={message.timestamp}
									onTypingProgress={handleTypingProgress}
									assistantName={personaName}
								/>
							))}
						</div>
					))}

					{loading ? (
						<div className="message-row assistant loading-row">
							<div className="message-avatar" aria-hidden="true">
								<KGPTLogo className="brand-mark" alt="" />
							</div>
							<div className="loading-bubble" aria-label="Assistant is typing">
								<span className="typing-dot" />
								<span className="typing-dot" />
								<span className="typing-dot" />
							</div>
							<span className="typing-label">{personaName} is typing...</span>
						</div>
					) : null}

					<div ref={endRef} />
				</div>
			)}
			{error ? <p className="chat-inline-error" role="alert">{error}</p> : null}
		</section>
	);
};

export default ChatWindow;
