# Salment

A small sales CRM with an AI agent.

**Live: https://salment.vercel.app**

> Use example data only. Do not enter real or sensitive information. Chat messages, and any records the agent looks up, are sent to Google's Gemini API on its free tier, where Google may use them to improve its products.

## What the agent does

- Searches customers, contacts and deals
- Summarises the pipeline by stage
- Lists overdue follow-ups
- Reads an attached picture, PDF, text or CSV file, and works from it; a voice note is written out as text you can correct before sending
- Proposes adding, updating or deleting a record. Nothing changes until you press **Approve**.

Without an account, records are saved only in your own browser. Sign in to keep records and chat history in a private Supabase account, protected by row-level security.

## Built with

- Next.js and TypeScript
- Google Gemini API: `gemini-3.5-flash-lite`, with `gemini-3.8-flash` as backup
- Vercel for hosting
- Claude Code wrote the code

## Run it yourself

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your own Gemini API key after `GEMINI_API_KEY=`. Git ignores this file.
3. `npm run dev` (tests: `npm test`)
