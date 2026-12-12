# Sculta Studio — Standalone App

An independent, mobile-first workspace for instructing an AI assistant to operate Sculta through MCP tools.

## Current stage: AI provider foundation

Included:
- Arabic RTL responsive application shell.
- Minimal Node.js 20+ HTTP server.
- Static asset serving with path traversal protection.
- Health endpoint at `/api/health`, including provider configuration status.
- Server-side Gemini adapter.
- Server-side OpenAI-compatible adapters for Groq and OpenRouter.
- Ordered provider fallback for timeouts, rate limits, and temporary upstream failures.
- Bounded JSON request size and prompt length.

Not connected yet:
- AI function/tool calling and bounded tool-execution loop.
- Sculta MCP transport or execution.
- Persistent conversation history and artifact storage.
- Authentication, per-user quotas, and production deployment hardening.
- Live provider requests (requires API keys in server environment).

The browser never receives provider API keys. Do not commit a real `.env` file.

## Run locally

From this directory:

```bash
cp .env.example .env
npm start
```

Open `http://127.0.0.1:3000`. Configure provider keys and model IDs in the server environment before using `POST /api/chat`.

## API

- `GET /api/health` — application and provider readiness.
- `POST /api/chat` — accepts `{"prompt":"..."}`, returns the provider, model, response, and whether fallback was used.

## Planned architecture

1. Provider adapters and quota-aware fallback.
2. AI tool/function calling with a bounded execution loop.
3. Tool orchestration: schema validation, execution audit, and explicit approval for destructive actions.
4. Sculta MCP client: connect only after confirming the installed Sculta server's supported transport and tool schemas.
5. Conversation store: persist messages, tool calls, results, and generated artifact references.
6. UI activation: enable prompt submission only after end-to-end tests pass.

## Sculta MCP contract

The verified upstream MCP transport, four tool names, argument contracts, and filesystem-root restrictions are documented in [docs/sculta-mcp-contract.md](docs/sculta-mcp-contract.md). The app has not yet completed a live MCP handshake.

## Security rules

- API keys and MCP credentials stay on the server.
- Never commit a real `.env` file.
- Never expose provider keys to browser JavaScript.
- Treat model output and tool results as untrusted input.
- Require confirmation for destructive or irreversible tool actions.
- Apply request limits and timeouts to model and MCP calls.
