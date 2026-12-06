# The Compass 🧭

**The Compass** is a modern, reflective AI guidance application designed to help users think clearly, gain self-awareness, and process life decisions through honest, non-judgmental dialogue. 

Moving away from generic platitudes and superficial motivational advice, **The Compass** acts as a sharp, empathetic companion. It uses OpenRouter for streamed AI responses and Supabase Auth/Postgres for signed-in accounts and persistence.

---

## 🌟 Key Features

### 💬 Mindful & Anti-Generic Conversational AI
- **Honest & Direct Guidance**: Focuses on clarity, reframing premises, and non-syrupy, actionable insights rather than repetitive validation.
- **Multi-Turn Chat Streaming**: Low-latency token-by-token response streaming built on Server-Sent Events (SSE).
- **Markdown & Code Support**: Full rich-text rendering with `react-markdown`, `remark-gfm`, and `remark-breaks`.
- **Character Typing Animation**: Smooth visual streaming with dynamic cancellation on new user submissions.

### 🧠 User-Controlled Memory
- Signed-in users can add, review, remove, and clear individual memory entries.
- Memory assertions and evidence are stored separately in Postgres.
- Automatic extraction and vector retrieval are not enabled in this storage migration stage.

### ⚡ AI Chat
- **Free model routing**: OpenRouter's `openrouter/free` router selects an available free chat model.

### 🌿 Well-being & Reflection UX Modules
- **Interactive Mood Check-in**: Track daily emotional states with visual mood selectors.
- **Mood Calendar & Streak Tracker**: Visualize historical mood trends and maintain continuous reflection streaks.
- **Daily Wisdom Card**: Contextual daily quotes and reflections presented once per day.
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
                    POST /api/chat   │   POST /api/memory/extract
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   Vercel Serverless Edge API Layer                      │
├────────────────────────────────────┬────────────────────────────────────┤
│ 1. Free Chat Model                 │ 2. Subconscious Memory Architect   │
│    (OpenRouter + SSE stream)       │    (Delta Fact Extraction + Zod)  │
├────────────────────────────────────┼────────────────────────────────────┤
│ 3. Free Embedding Model            │ 4. SSE Realtime Text Stream        │
│    (OpenRouter embeddings)         │    (streamText Event Stream)      │
└────────────────────────────────────┴────────────────────────────────────┘
                                     │
                       Supabase DB   │   Supabase Auth
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Supabase Auth + PostgreSQL                           │
│   Row Level Security | conversations/messages | memory entities/assertions │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 💻 Tech Stack

- **Frontend**: React 19, Vite, Vanilla CSS / Custom Animations, `ogl` (WebGL canvas background)
- **Backend / APIs**: Vercel Serverless Functions (Node.js ES Modules)
- **AI Core & Orchestration**: Vercel AI SDK (`ai`, `@ai-sdk/openai`), Zod Structured Output Parsing
- **LLM Engine**: OpenRouter free chat models and NVIDIA Nemotron free embeddings
- **Authentication & Database**: Supabase Auth, Google OAuth, PostgreSQL, Row Level Security
- **Deployment & Hosting**: Vercel

---

## 📁 Project Structure

```text
The-Compass/
├── api/
│   ├── chat.js                  # SSE Streaming handler + Intent Classifier Router
│   └── memory/
│       └── extract.js           # Subconscious Memory Delta Extractor API
├── public/
├── src/
│   ├── assets/                  # Icons, graphics, and visual assets
│   ├── components/
│   │   ├── CalmBackground.jsx    # WebGL / OGL smooth ambient canvas
│   │   ├── ChatInput.jsx         # Auto-resizing input box with action triggers
│   │   ├── ChatWindow.jsx        # Scroll-managed chat feed with typing indicator
│   │   ├── DailyWisdomCard.jsx   # Reflection card overlay
│   │   ├── MessageBubble.jsx     # Markdown renderer with code formatting
│   │   ├── MoodCalendar.jsx      # Visual calendar view for historical moods
│   │   ├── MoodCheckInCard.jsx   # Interactive daily mood prompt
│   │   ├── Sidebar.jsx           # Conversation thread management & drawer
│   │   └── UserProfilePanel.jsx # Profile settings & memory controls
│   ├── hooks/
│   │   └── useChatSessions.js   # Supabase chat and memory state
│   ├── pages/
│   │   ├── ChatPage.jsx         # Main application workspace
│   │   └── LoginPage.jsx        # Auth landing page
│   ├── services/
│   │   ├── authService.js       # Supabase Auth workflows
│   │   ├── chatService.js       # Stream consumer service for SSE API
│   │   ├── supabase.js          # Supabase browser client
│   │   └── moodService.js       # Mood logging & analytics service
├── supabase/
│   └── migrations/              # PostgreSQL schema and RLS policies
│   └── main.jsx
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
only the missing variables to the existing file. Apply the SQL migration in
`supabase/migrations` before signed-in chat and memory storage can work. The
Supabase secret key is used only by the server-side account deletion endpoint;
never expose it in browser code.

To initialize a new Supabase project:
1. Copy the project URL and publishable key into the four Supabase variables in `.env.local`.
2. Run `supabase/migrations/20261204210000_initial_storage.sql` in the Supabase SQL Editor.
3. Enable Email provider in **Authentication → Providers**. For Google sign-in, configure the Google provider credentials, register the Supabase callback URL with Google, and add local/production app URLs to Supabase's allowed redirect URLs.
4. Add a server-only `SUPABASE_SECRET_KEY` for account deletion. Do not prefix it with `VITE_`.
5. Restart the Vite server after editing `.env.local`.

---

## 🚀 Deployment

1. Push your repository to GitHub.
2. Import the repository into your **Vercel** dashboard.
3. Configure the environment variables for OpenRouter and Supabase.
4. Apply the Supabase SQL migration and deploy. Vercel exposes the `/api/*` endpoints as serverless functions.

---

## 📄 License

This project is open-source under the MIT License.
