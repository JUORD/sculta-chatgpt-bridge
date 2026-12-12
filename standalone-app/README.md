# Sculta Studio — Standalone App

An independent, mobile-first workspace for instructing an AI assistant to operate Sculta through MCP tools.

## Current stage: foundation

Included:
- Arabic RTL responsive application shell.
- Minimal Node.js 20+ HTTP server.
- Static asset serving with path traversal protection.
- Health endpoint at `/api/health`.
- Server-side environment template for future provider credentials.

Not connected yet:
- Gemini, Groq, or OpenRouter API calls.
- AI tool/function calling.
- Sculta MCP transport or execution.
- User accounts, persistent conversations, and file storage.

The interface intentionally keeps sending disabled until the server-side AI and tool-execution layers are implemented and tested.

## Run locally

From this directory:

```bash
cp .env.example .env
npm start
```

Open `http://127.0.0.1:3000`.

Node.js 20 or newer is required. No third-party packages are needed for this foundation.

## Planned architecture

1. Provider adapters: Gemini native API and OpenAI-compatible providers (Groq, OpenRouter).
2. AI router: provider selection, quota/error classification, safe fallback, and model capability registry.
3. Tool orchestration: bounded tool-call loop, schema validation, execution audit, and explicit approval for destructive actions.
4. Sculta MCP client: connect only after confirming the installed Sculta server's supported transport and tool schemas.
5. Conversation store: persist messages, tool calls, results, and generated artifact references.
6. UI activation: enable prompt submission only after end-to-end tests pass.

## Security rules

- API keys and MCP credentials stay on the server.
- Never commit a real `.env` file.
- Never expose provider keys to browser JavaScript.
- Treat model output and tool results as untrusted input.
- Require confirmation for destructive or irreversible tool actions.
- Apply request limits and timeouts to model and MCP calls.
