# Sculta MCP integration contract

Verified against the upstream Sculta repository's API reference for version 0.4.6.

## Transport

- Server command: `npx -y -p sculta-3d sculta-mcp`
- Transport: newline-delimited JSON-RPC 2.0 over stdin/stdout.
- MCP protocol version: `2024-11-05`.
- Handshake methods: `initialize`, then `notifications/initialized`.
- Discovery: `tools/list`.
- Execution: `tools/call`.

The app should run this process on the server, never in the user's browser.

## Tool allowlist and schemas

### `eval`

```json
{
  "code": "string",
  "strict": true,
  "out": ["optional output paths"],
  "part": "optional part name",
  "scene": false,
  "size": 512,
  "view": "quad"
}
```

Runs Sculta-Pipe transactionally. Strict validation is enabled by default and failed geometry rolls back.

### `inspect`

```json
{
  "topic": "optional: deform | curves | uv | normals | remesh | scene",
  "part": "optional part name",
  "lint": false
}
```

Reads scene state, part details, domain specifications, or craftsmanship lint.

### `tx`

```json
{
  "action": "checkpoint | rollback | undo | reset",
  "tag": "optional checkpoint tag"
}
```

Manages scene checkpoints and undo operations. Treat rollback/reset as state-changing actions and expose them clearly in the UI.

### `export`

```json
{
  "path": "optional output path",
  "paths": ["optional list of output paths"],
  "part": "optional part name",
  "scene": false,
  "size": 512,
  "view": "quad"
}
```

Exports geometry or preview files. The app must constrain output paths to the active project directory.

## Filesystem boundary

Sculta MCP supports `--root DIR` (or `SCULTA_MCP_ROOT=DIR[:DIR]`) to restrict file reads/writes. The app must start the process with a dedicated project root. Never run it without a root in a hosted environment that accepts user-generated prompts.

## Implementation rules

1. Discover the actual tool definitions with `tools/list` at runtime; do not hardcode the complete JSON schemas as the source of truth.
2. Only allow the four expected tool names: `eval`, `inspect`, `tx`, and `export`.
3. Validate tool arguments against the discovered input schema before forwarding.
4. Keep the MCP process and session on the server.
5. Put strict output-path validation in the app as well as the Sculta root restriction.
6. Apply request timeouts, bounded tool-call loops, and execution logs.
7. Ask for explicit confirmation before destructive operations such as `tx.reset`, `tx.rollback`, or replacing existing exports.

## Upstream references

- `wrong-nebula/sculta/docs/how-to/connect-ai-agents.md`
- `wrong-nebula/sculta/docs/reference/apis.md`

The upstream reference describes the stdio transport and tool contracts. The app has not yet performed a live MCP handshake; that remains an integration test.
