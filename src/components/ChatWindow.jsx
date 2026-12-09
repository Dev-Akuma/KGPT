import { useCallback, useEffect, useRef, useState } from 'react';
import DailyWisdomCard from './DailyWisdomCard';
import MessageBubble from './MessageBubble';
import SessionGreetingCard from './SessionGreetingCard';
import KGPTLogo from './KGPTLogo';

const BOTTOM_THRESHOLD = 120;
const STARTER_PROMPTS = [
	'I just need to talk',
	'Help me sort through something',
	'Ask me a question to get started',
	'Offer me a different perspective',
];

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

const ChatWindow = ({
	messages,
	loading,
	messagesLoading,
	activeChatId,
	onStarterSelect,
	starterDisabled = false,
	showDailyWisdom = false,
	onDismissDailyWisdom,
	sessionGreeting,
	userName,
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
			{sessionGreeting ? <SessionGreetingCard greeting={sessionGreeting} /> : null}
			{showDailyWisdom ? <DailyWisdomCard onDismiss={onDismissDailyWisdom} /> : null}

			{messagesLoading ? (
				<div className="empty-state">
					<h1>Opening your conversation</h1>
					<p>Give me a moment to bring it back.</p>
				</div>
			) : messages.length === 0 ? (
				<div className="empty-state">
					{!sessionGreeting ? (
						<>
							<p className="empty-state-eyebrow">A little space for you</p>
							<h1>{userName ? `Good to see you, ${userName}.` : 'You can start anywhere.'}</h1>
							<p className="empty-state-copy">
								No need to have the perfect words. I’m here to listen and think it through with you.
							</p>
						</>
					) : null}

					<div className="starter-chips" role="list" aria-label="Conversation starters">
						{STARTER_PROMPTS.map((starter) => (
							<button
								key={starter}
								type="button"
								role="listitem"
								className="starter-chip"
								onClick={() => onStarterSelect?.(starter)}
								disabled={starterDisabled}
							>
								{starter}
							</button>
						))}
					</div>
				</div>
			) : (
				<div className="message-list">
					{messageGroups.map((group) => (
						<div className="conversation-day-group" key={group.key}>
							<div className="conversation-day-divider">
								<time dateTime={group.date.toISOString()}>{group.label}</time>
							</div>
							{group.messages.map(({ message, index }) => (
								<MessageBubble
									key={getMessageKey(message, index)}
									role={message.role}
									content={message.content}
									timestamp={message.timestamp}
									onTypingProgress={handleTypingProgress}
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
							<span className="typing-label">Kittu is thinking...</span>
						</div>
					) : null}

					<div ref={endRef} />
				</div>
			)}
		</section>
	);
};

export default ChatWindow;
