export const TERMS_SECTIONS = [
  {
    title: 'What The Compass does',
    content:
      'The Compass provides AI-assisted conversations, chat history, profile memory, and mood check-ins. It is a reflection and journaling tool, not a therapist, medical provider, or emergency service. AI responses can be inaccurate and should not be treated as professional advice.',
  },
  {
    title: 'Information we handle',
    content:
      'When you create an account, Supabase Authentication processes your email and sign-in credentials (or identity information provided by Google). Signed-in users’ conversation titles, messages, profile settings, and memory entries are stored in the project’s Supabase database. Temporary guest chats are held in browser memory and are not saved to an account, but their messages are still sent to the AI service to generate replies. Memory entries manually added in the personalization panel are stored as individual records with a short supporting excerpt. Mood check-ins and a small set of display preferences are stored in this browser’s local storage; they are not currently synced to your account.',
  },
  {
    title: 'How information is used and shared',
    content:
      'We use account data to sign you in, save and display your chats, and provide account features. To generate chat replies and derive or search profile memories, the app sends the relevant message text, recent conversation context, and, when applicable, selected profile-memory context to our server and OpenRouter, which routes requests to an AI model provider. Memory extraction and embedding requests also send conversation text or memory facts to OpenRouter. OpenRouter and its model providers process those requests under their own terms and privacy practices; their retention or model-training practices may vary. Do not include information you are not comfortable sending to these providers.',
  },
  {
    title: 'Memory and your choices',
    content:
      'Memory is intended to help personalize responses. In the current implementation, memory entries are added explicitly by you in the personalization panel; automatic extraction from conversation is not enabled. You can review, remove, or clear memory entries in the app. Turning off memory prevents saved entries from being included in chat context but does not delete them; turn it back on or clear the entries to change that.',
  },
  {
    title: 'Storage, security, and retention',
    content:
      'Account data is handled by Supabase Authentication, and account, chat, and memory records are stored in Supabase Postgres with user-scoped database access policies. Mood history and certain display preferences are stored locally in your browser and may remain there after account deletion until browser data is cleared. We do not set a separate fixed retention period in the app. No internet service can promise perfect security, so please avoid sharing passwords or information you need to keep confidential.',
  },
  {
    title: 'Deletion and account controls',
    content:
      'You can delete chats and clear memory in the app. Account deletion removes the Supabase Authentication account and associated account, chat, and memory records. It does not clear local browser storage, nor can the app control retention by Supabase, OpenRouter, or model providers under their own policies. You can clear browser site data separately.',
  },
  {
    title: 'Using the service',
    content:
      'Use The Compass lawfully and do not use it to harm others, interfere with the service, or submit content you do not have the right to share. You are responsible for your account activity. We may update the service and this notice as the product changes. Continuing to use the service after an update means you have had an opportunity to review the updated notice.',
  },
  {
    title: 'Questions about this notice',
    content:
      'The in-page assistant can summarize these sections, but it may make mistakes. The written notice above takes precedence over an assistant response. This product notice is not legal advice and should be reviewed by qualified counsel before being relied on as a complete legal policy.',
  },
];

export const TERMS_DOCUMENT = TERMS_SECTIONS
  .map(({ title, content }) => `${title}\n${content}`)
  .join('\n\n');
