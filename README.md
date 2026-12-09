# The Compass 🧭

**The Compass** is a modern, reflective AI guidance application designed to help users think clearly, gain self-awareness, and process life decisions through honest, non-judgmental dialogue. 

Moving away from generic platitudes and superficial motivational advice, **The Compass** acts as a sharp, empathetic companion. It uses OpenRouter for streamed AI responses and Supabase Auth/Postgres for signed-in accounts and persistence.

---

## 🌟 Key Features

### 💬 Mindful & Anti-Generic Conversational AI
- **Honest & Direct Guidance**: Focuses on clarity, reframing premises, and non-syrupy, actionable insights rather than repetitive validation.
- **Multi-Turn Chat Streaming**: Low-latency token-by-token response streaming built on Server-Sent Events (SSE).
- **Markdown & Code Support**: Full rich-text rendering with `react-markdown`, `remark-gfm`, and `remark-breaks`.

### 🧠 User-Controlled Memory
- Signed-in users can add, review, remove, and clear individual memory entries.
- Memory assertions and evidence are stored separately in Postgres.
- Memory is entered and managed by the user; automatic extraction and vector retrieval are not enabled.

### ⚡ AI Chat
- **Free model routing**: OpenRouter's `openrouter/free` router selects an available free chat model.

### 🌿 Well-being & Reflection UX Modules
- **Daily Wisdom Card**: A daily reflection shown once per day.
- **Personalized Session Greetings**: Tailored greetings synthesized from stored memory insights.

### 🔒 Dual-Mode Access & Cloud Persistence
- **Guest Mode**: Privacy-focused, in-memory local session for instant interaction without sign-in.
- **Authenticated Mode**: Supabase Authentication and Postgres persistence (Email/Password & Google OAuth).

---

## 🛠️ Architecture & System Design

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                            React 19 Frontend                            │
│           (Vite + Custom CSS Modules + Interactive Background)           │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                    POST /api/chat   │ POST /api/terms-assistant
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                 Vercel Serverless API Layer                            │
├────────────────────────────────────┬────────────────────────────────────┤
│ 1. Chat (OpenRouter + SSE)         │ 2. Terms assistant                 │
│ 3. Account deletion (Supabase admin, server-only key)                   │
└────────────────────────────────────┴────────────────────────────────────┘
                                     │
                       Supabase DB   │   Supabase Auth
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Supabase Auth + PostgreSQL                           │
│   Row Level Security | people/conversations/messages | memory             │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 💻 Tech Stack

- **Frontend**: React 19, Vite, custom CSS
- **Backend / APIs**: Vercel Serverless Functions (Node.js ES Modules)
- **AI Core & Orchestration**: Vercel AI SDK (`ai`, `@ai-sdk/openai`)
- **LLM Engine**: OpenRouter free chat model routing
- **Authentication & Database**: Supabase Auth, Google OAuth, PostgreSQL, Row Level Security
- **Deployment & Hosting**: Vercel

---

## 📁 Project Structure

```text
The-Compass/
├── api/
│   ├── _utils/                  # OpenRouter and Supabase server helpers
│   ├── account/delete.js        # Authenticated account deletion
│   ├── chat.js                  # Streamed companion responses
│   └── terms-assistant.js       # Questions about the privacy notice
├── src/
│   ├── assets/                  # Brand icons and graphics
│   ├── components/
│   │   ├── ChatInput.jsx        # Message composer
│   │   ├── ChatWindow.jsx       # Dated conversation timeline
│   │   ├── MessageBubble.jsx    # Markdown message rendering
│   │   ├── Sidebar.jsx          # People and persistent thread navigation
│   │   └── UserProfilePanel.jsx # Memory controls
│   ├── hooks/
│   │   ├── useChatSessions.js  # Supabase chat and memory state
│   │   └── useGuestChat.js     # In-memory guest chat
│   ├── pages/
│   │   ├── ChatPage.jsx        # Main companion workspace
│   │   └── LoginPage.jsx       # Authentication and privacy notice
│   ├── services/
│   │   ├── authService.js      # Supabase Auth workflows
│   │   ├── chatService.js      # Supabase conversations and messages
│   │   ├── supabase.js         # Supabase browser client
│   │   └── userMemoryService.js # User-controlled profile memory
│   └── content/
│       └── termsContent.js     # Privacy notice source content
├── supabase/
│   └── migrations/             # PostgreSQL schema and RLS policies
├── package.json
└── vite.config.js
```

---

## 🔌 API Reference

### `POST /api/chat`
Streams assistant responses token-by-token via Server-Sent Events (SSE).

**Request Body:**
```json
{
  "input": "I am feeling stuck between sticking with my job and starting a company.",
  "userProfileContext": "Core goals: independence; Shadow work: fear of financial instability.",
  "history": [
    { "role": "user", "content": "I need some advice on career decisions." },
    { "role": "assistant", "content": "What is driving the urge to change right now?" }
  ]
}
```

**Response Format:** `text/event-stream`
```text
data: {"chunk":"It sounds like "}
data: {"chunk":"you are weighing security against autonomy..."}
...
data: {"done":true}
```

---

### `POST /api/terms-assistant`
Answers questions using only the Terms and Privacy Notice. The request body is
`{ "question": "What data is sent to the AI provider?" }`; the JSON response is
`{ "answer": "..." }`. The question is sent to the configured OpenRouter model.

---

## ⚡ Getting Started

### 1. Prerequisites
- Node.js (v22+ recommended)
- An OpenRouter API key
- A Supabase project with Email/Password enabled (and Google OAuth configured if needed)

### 2. Environment Setup
Create a `.env.local` file in the root directory:

```env
# Browser-safe Supabase configuration
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key

# Server-side Supabase configuration
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key

# Server-side AI provider key
OPENROUTER_API_KEY=your_openrouter_api_key
```

### 3. Installation & Local Development

```bash
# Install dependencies
npm install

# Run the app, including local API routes
npm run dev
```

The local Vite server exposes the same `/api/*` routes used by the app. Copy
`.env.example` to `.env.local` if you do not already have one; otherwise add
only the missing variables to the existing file. Apply the SQL migrations in
`supabase/migrations` before signed-in chat, AI persona threads, and memory storage can work. The
Supabase secret key is used only by the server-side account deletion endpoint;
never expose it in browser code.

To initialize a new Supabase project:
1. Copy the project URL and publishable key into the four Supabase variables in `.env.local`.
2. Run `supabase/migrations/20261204210000_initial_storage.sql` in the Supabase SQL Editor.
3. Run `supabase/migrations/20261210000100_ai_persona_threads.sql` to enable one persistent thread per AI persona. Existing conversations remain available under **Previous threads**.
4. Enable Email provider in **Authentication → Providers**. For Google sign-in, configure the Google provider credentials, register the Supabase callback URL with Google, and add local/production app URLs to Supabase's allowed redirect URLs.
5. Add a server-only `SUPABASE_SECRET_KEY` for account deletion. Do not prefix it with `VITE_`.
6. Restart the Vite server after editing `.env.local`.

For an existing project that already applied the initial storage migration,
apply `supabase/migrations/20261210000100_ai_persona_threads.sql` before using
persona threads. The migration reloads PostgREST's schema cache; if the API
still reports stale schema, refresh the schema cache in the Supabase project.

---

## 🚀 Deployment

1. Push your repository to GitHub.
2. Import the repository into your **Vercel** dashboard.
3. Configure the environment variables for OpenRouter and Supabase.
4. Apply the Supabase SQL migrations and deploy. Vercel exposes the `/api/*` endpoints as serverless functions.

---

## 📄 License

This project is open-source under the MIT License.
