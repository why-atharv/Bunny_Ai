# 🐰 BUNNY — Voice AI

A real-time, voice-first AI companion with persistent Supabase memory, a sassiness engine, dual voice modes (Live + TTS), **34 animated background themes**, and a celestial glassmorphism dashboard.

## ✨ Highlights

- **Auth Gate** — password `xxxx` and up to 10 Gemini API keys (rotatable in Settings)
- **Live mode** — `gemini-3.1-flash-live-preview` with 16 kHz PCM in, 24 kHz PCM out, tool calling (`openWebsite`, `closeTab`, `playYouTubeVideo`, `searchWeb`) and barge-in
- **TTS mode** — Browser `SpeechRecognition` → `gemini-2.5-flash` text → `gemini-2.5-flash-preview-tts` speech
- **Bunny persona** — Hinglish, cute + flirty + playful roaster (never offensive); anti-hallucination contract: she searches the web for anything she isn't sure about (real lyrics, news, scores) instead of inventing. Anti-echo rules stop her from repeating herself or saying her sentences twice.
- **Name-first flow** — on first connect Bunny asks your name; she then remembers it for the session and uses it naturally
- **34 themes** — animated canvas backgrounds (stars, sakura petals, hearts, bubbles, snow, fireflies, waves, orbs, shooting stars, synthwave grid and more), each with a matching UI color theme; selectable from Settings with live mini-previews, remembered between sessions
- **Sassiness engine** — Low / Balanced / Extreme
- **Cuter avatar** — SVG bunny with eased head sway, breathing ears, lip-sync, blink patterns, happy-arc eyes while speaking, blush, sparkles
- **Memory** — Supabase `chat_sessions` + `chat_messages`
- **Dashboard** — Current Affairs, Productivity Hub, Currency Converter, Stock Market Analyzer
- **Fully responsive** — phone, tablet and desktop

## 🧱 Tech Stack

- React 19 + TypeScript + Vite
- `@google/genai` (Live + TTS + text)
- `@supabase/supabase-js`
- Tailwind CSS (via CDN — zero build step)
- Browser `AudioContext` + `AudioWorklet` + `ScriptProcessor` fallback

## 🚀 Setup

```bash
npm install
cp .env.example .env       # add your Supabase URL + anon key
npm run dev                # http://localhost:5173
```

Then:

1. Create a Supabase project and run `sql/supabase.sql` in the SQL editor.
2. Add the URL + anon key to `.env`.
3. Open the app, enter password `2004`, paste a Gemini API key.
4. Tap the mic to start. Bunny greets you and asks your name first.
5. Open ⚙ Settings to pick one of the 34 background themes.

## 🧠 Architecture

```
src/
├─ App.tsx                 # Router shell, top bar, view switching
├─ lib/
│  ├─ state.tsx            # AppProvider / global state (sassiness, mode, conn, theme, userName)
│  ├─ audio.ts             # AudioStreamer (mic PCM16@16k, playback PCM@24k)
│  ├─ liveSession.ts       # Gemini Live wrapper (tools + transcripts + name spotting)
│  ├─ tts.ts               # SpeechRecognition + Gemini text + TTS (self-echo muted)
│  ├─ supabase.ts          # Sessions + messages CRUD
│  ├─ themes.ts            # 34 background/catalog themes
│  └─ api.ts               # GoogleGenAI factory + persona system prompt
└─ components/
   ├─ AuthGate.tsx
   ├─ AssistantView.tsx
   ├─ BunnyAvatar.tsx       # SVG bunny + eased animation + lip-sync
   ├─ AnimatedBackground.tsx# Universal themed canvas renderer
   ├─ ThemePicker.tsx       # Mini-preview grid for all themes
   ├─ SettingsPanel.tsx
   ├─ Clock.tsx
   ├─ CurrentAffairs.tsx
   ├─ ProductivityHub.tsx
   ├─ CurrencyConverter.tsx
   └─ StockAnalyzer.tsx
```

State machine: `idle → connecting → listening ↔ speaking`.

## 🔐 Safety

- No secrets in source. Keys live in the Auth Gate (memory only) and `.env`.
- API keys never leave the browser.
- All Supabase access uses the **anon** key — tighten the RLS policies in `sql/supabase.sql` before exposing this app to anyone other than yourself.
