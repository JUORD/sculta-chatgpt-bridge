# Sculta → ChatGPT MCP Bridge (deployment starter)

This project wraps Sculta's documented stdio MCP server with Supergateway's
Streamable HTTP transport so a compatible ChatGPT custom MCP connection can
reach `/mcp`.

## Architecture

ChatGPT custom MCP client → HTTPS `/mcp` → Supergateway → `sculta-mcp` (stdio)

Sculta documents these MCP tools: `eval`, `inspect`, `tx`, and `export`.

## Important security status

**This starter currently has NO AUTHENTICATION. Do not deploy it as a public
production endpoint.** Anyone who discovers the URL could invoke the exposed
modeling tools and consume the hosting service's resources.

ChatGPT custom MCP setup documents OAuth, no authentication, or mixed
OAuth/no-auth. Do not assume that a generic static Bearer API key is accepted
as a ChatGPT custom MCP authentication method.

Before public deployment, add a proper OAuth authorization server and configure
the MCP tool security metadata, or keep the service private and use a supported
secure tunnel. Do not place personal files or secrets in the Sculta service.

## Local smoke test (after installing Node.js 20+)

```bash
npm install
npm start
```

The MCP endpoint is:

```text
http://localhost:10000/mcp
```

Health endpoint:

```text
http://localhost:10000/healthz
```

Use MCP Inspector with Streamable HTTP to verify initialization and the tools
list. Do not consider the service connected until `eval`, `inspect`, `tx`, and
`export` appear and a harmless test call succeeds.

## Render deployment

1. Push this folder to a new GitHub repository.
2. In Render, create a Blueprint from that repository.
3. Review the service configuration before deploying.
4. Keep it private / do not connect ChatGPT publicly until OAuth protection
   has been implemented and tested.
5. After secure deployment, use the final HTTPS URL ending in `/mcp` when
   adding a custom MCP server in ChatGPT on the web.

## Notes

- Render web services must listen on `0.0.0.0` and the provided `PORT`.
- `render.yaml` currently requests Render's `free` plan. Confirm that this
  plan is available for the service in your Render account before deploying.
- Package versions use `latest` for this starter. Pin and lock tested versions
  before production.
