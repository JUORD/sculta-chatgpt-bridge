# Sculta → ChatGPT MCP Bridge

A protected remote Streamable HTTP bridge for the Sculta stdio MCP server.

## Architecture

ChatGPT → HTTPS /mcp → Auth0 JWT verification → Supergateway → sculta-mcp (stdio)

## Security

- The public `/mcp` endpoint requires an Auth0-signed access token.
- Tokens are verified using the tenant JWKS, exact issuer, exact audience/resource URL, RS256, expiry, and the `mcp:tools` scope.
- Missing or invalid tokens receive HTTP 401 with a Protected Resource Metadata challenge.
- OAuth discovery metadata is served at:
  - `/.well-known/oauth-protected-resource`
  - `/.well-known/oauth-protected-resource/mcp`
- The Supergateway process listens only on loopback and is not directly exposed.
- `/healthz` is public for Render health checks and exposes no secrets.

Do not deploy until the Auth0 API Identifier is set to the exact public MCP URL, including `/mcp`, and the same value is configured as `MCP_RESOURCE_URL`.

## Required Render environment variables

- `AUTH0_DOMAIN`: Auth0 tenant domain, for example `dev-xxxx.us.auth0.com` (without protocol).
- `MCP_RESOURCE_URL`: optional on Render; the app derives it from Render's `RENDER_EXTERNAL_URL`. For local hosting, set the exact public HTTPS URL ending in `/mcp`.
- `UPSTREAM_PORT`: internal port, defaults to `10001`.

Render supplies `PORT` and `RENDER_EXTERNAL_URL` automatically.

## Auth0 setup

1. Enable Resource Parameter Compatibility Profile.
2. Enable Client ID Metadata Document Registration and Dynamic CIMD Registration.
3. Create an Auth0 API whose Identifier exactly matches `MCP_RESOURCE_URL`.
   Auth0 API Identifiers cannot be edited after creation. The currently created
   placeholder Identifier (`https://sculta-mcp-api`) will therefore need to be
   replaced by deleting that placeholder API and creating the final API only
   after the Render public URL is known.
4. On the final API, add the permission `mcp:tools`.
5. Ensure the final API uses RS256 signing.
6. Use the Auth0 tenant domain as `AUTH0_DOMAIN`.

The MCP client (ChatGPT) uses its own CIMD document as its client identity. The Auth0 application's Client ID is not the ChatGPT CIMD client ID. Do not expose or commit any Client Secret.

## Local run

Requires Node.js 20+.

```bash
npm install
AUTH0_DOMAIN=your-tenant.us.auth0.com \
MCP_RESOURCE_URL=https://your-service.example.com/mcp \
npm start
```

The public-facing server listens on `PORT`; Supergateway listens on loopback at `UPSTREAM_PORT`.

## Important limitations

- The gateway currently enforces one shared `mcp:tools` scope for all Sculta tools. Add narrower per-tool scopes if access is later shared with other users.
- Sculta tools may modify or export project data. Only connect trusted clients and review tool calls.
- Render's free service may sleep or have cold starts. Confirm current plan availability in your account.
- Package versions should be pinned and lockfile committed after a successful end-to-end test.
- Do not put secrets in GitHub or in the repository's `.env.example`.
