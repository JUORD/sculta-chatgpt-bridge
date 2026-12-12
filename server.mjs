import http from "node:http";
import { spawn } from "node:child_process";
import { createRemoteJWKSet, jwtVerify } from "jose";

const PORT = Number(process.env.PORT || 10000);
const UPSTREAM_PORT = Number(process.env.UPSTREAM_PORT || 10001);
const AUTH0_DOMAIN = (process.env.AUTH0_DOMAIN || "").trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
const renderBaseUrl = (process.env.RENDER_EXTERNAL_URL || "").trim().replace(/\/+$/, "");
const MCP_RESOURCE_URL = (process.env.MCP_RESOURCE_URL || (renderBaseUrl ? `${renderBaseUrl}/mcp` : "")).trim();

if (!AUTH0_DOMAIN) throw new Error("Missing required environment variable: AUTH0_DOMAIN");
if (!MCP_RESOURCE_URL) throw new Error("Missing required environment variable: MCP_RESOURCE_URL");

const resourceUrl = new URL(MCP_RESOURCE_URL);
if (resourceUrl.protocol !== "https:" || resourceUrl.search || resourceUrl.hash || !resourceUrl.pathname.endsWith("/mcp")) {
  throw new Error("MCP_RESOURCE_URL must be the public HTTPS MCP endpoint and end in /mcp");
}

const issuer = `https://${AUTH0_DOMAIN}/`;
const metadataUrl = `${resourceUrl.origin}/.well-known/oauth-protected-resource/mcp`;
const jwks = createRemoteJWKSet(new URL(`https://${AUTH0_DOMAIN}/.well-known/jwks.json`));

const upstream = spawn("npx", [
  "--yes",
  "supergateway",
  "--stdio",
  "npx -y -p sculta-3d sculta-mcp",
  "--outputTransport",
  "streamableHttp",
  "--streamableHttpPath",
  "/mcp",
  "--healthEndpoint",
  "/healthz",
  "--stateful",
  "--port",
  String(UPSTREAM_PORT),
  "--host",
  "127.0.0.1",
  "--logLevel",
  "info"
], {
  stdio: ["ignore", "inherit", "inherit"],
  env: process.env
});

upstream.on("exit", (code, signal) => {
  console.error(`Supergateway exited (code=${code}, signal=${signal})`);
  if (!shuttingDown) process.exitCode = code || 1;
});

let shuttingDown = false;
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    shuttingDown = true;
    upstream.kill(signal);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  });
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
    "cache-control": "no-store",
    ...extraHeaders
  });
  res.end(payload);
}

function sendUnauthorized(res, error = "invalid_token") {
  res.setHeader("www-authenticate", `Bearer resource_metadata="${metadataUrl}", scope="mcp:tools", error="${error}"`);
  sendJson(res, 401, { error: "unauthorized", message: "A valid Auth0 access token is required." });
}

async function authenticate(req, res) {
  const header = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    sendUnauthorized(res, "invalid_token");
    return false;
  }

  try {
    const { payload } = await jwtVerify(match[1], jwks, {
      issuer,
      audience: MCP_RESOURCE_URL,
      algorithms: ["RS256"],
      clockTolerance: 5,
      requiredClaims: ["exp", "iat"]
    });
    const scopes = typeof payload.scope === "string" ? payload.scope.split(/\s+/) : [];
    if (!scopes.includes("mcp:tools")) {
      sendUnauthorized(res, "insufficient_scope");
      return false;
    }
    return true;
  } catch (error) {
    console.warn("Rejected MCP request: token validation failed.");
    sendUnauthorized(res, "invalid_token");
    return false;
  }
}

function proxyToSupergateway(req, res) {
  const headers = { ...req.headers };
  for (const name of ["host", "connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "authorization"]) {
    delete headers[name];
  }
  headers.host = `127.0.0.1:${UPSTREAM_PORT}`;

  const proxyReq = http.request({
    hostname: "127.0.0.1",
    port: UPSTREAM_PORT,
    method: req.method,
    path: req.url,
    headers
  }, (proxyRes) => {
    const responseHeaders = { ...proxyRes.headers };
    for (const name of ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"]) {
      delete responseHeaders[name];
    }
    res.writeHead(proxyRes.statusCode || 502, responseHeaders);
    proxyRes.pipe(res);
  });

  proxyReq.on("error", () => {
    if (!res.headersSent) sendJson(res, 502, { error: "upstream_unavailable" });
    else res.destroy();
  });
  req.on("aborted", () => proxyReq.destroy());
  req.pipe(proxyReq);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/healthz") {
    const ready = await new Promise((resolve) => {
      const probe = http.get({ hostname: "127.0.0.1", port: UPSTREAM_PORT, path: "/healthz", timeout: 1500 }, (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      });
      probe.on("error", () => resolve(false));
      probe.on("timeout", () => {
        probe.destroy();
        resolve(false);
      });
    });
    const alive = ready && upstream.exitCode === null && !upstream.killed;
    return sendJson(res, alive ? 200 : 503, { status: alive ? "ok" : "starting" });
  }

  if (req.method === "GET" && (
    url.pathname === "/.well-known/oauth-protected-resource" ||
    url.pathname === "/.well-known/oauth-protected-resource/mcp"
  )) {
    return sendJson(res, 200, {
      resource: MCP_RESOURCE_URL,
      authorization_servers: [issuer],
      scopes_supported: ["mcp:tools"],
      bearer_methods_supported: ["header"]
    });
  }

  if (url.pathname !== "/mcp") {
    return sendJson(res, 404, { error: "not_found" });
  }

  if (!["GET", "POST", "DELETE"].includes(req.method)) {
    res.setHeader("allow", "GET, POST, DELETE");
    return sendJson(res, 405, { error: "method_not_allowed" });
  }

  if (!(await authenticate(req, res))) return;
  proxyToSupergateway(req, res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Protected Sculta MCP bridge listening on port ${PORT}`);
  console.log(`MCP resource: ${MCP_RESOURCE_URL}`);
});
