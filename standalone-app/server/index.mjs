import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.mjs";
import { generateAssistantReply, getProviderStatus } from "./ai-router.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../web");
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store"
  });
  res.end(body);
}

async function readJson(req, maxBytes = 32768) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const error = new Error("Request body is too large");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON");
    error.status = 400;
    throw error;
  }
}

async function serveStatic(req, res, pathname) {
  let requested;
  try {
    requested = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { error: "invalid_path" });
  }

  const filePath = path.resolve(webRoot, "." + requested);
  if (filePath !== webRoot && !filePath.startsWith(webRoot + path.sep)) {
    return sendJson(res, 403, { error: "forbidden" });
  }

  try {
    const content = await readFile(filePath);
    const type = mimeTypes[path.extname(filePath)] || "application/octet-stream";
    res.writeHead(200, {
      "content-type": type,
      "content-length": content.length,
      "x-content-type-options": "nosniff",
      "cache-control": config.nodeEnv === "production" ? "no-cache" : "no-store"
    });
    res.end(content);
  } catch {
    sendJson(res, 404, { error: "not_found" });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, {
      status: "ok",
      app: "sculta-studio",
      stage: "ai-provider-foundation",
      providers: getProviderStatus(),
      sculta: "not-connected"
    });
  }

  if (req.method === "POST" && url.pathname === "/api/chat") {
    try {
      const body = await readJson(req);
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt || prompt.length > 12000) {
        return sendJson(res, 400, { error: "prompt_must_be_between_1_and_12000_characters" });
      }

      const result = await generateAssistantReply([
        { role: "system", content: "You are the assistant inside Sculta Studio. Be accurate. Do not claim to have executed Sculta tools; the Sculta connection is not active yet." },
        { role: "user", content: prompt }
      ]);

      return sendJson(res, 200, {
        provider: result.provider,
        model: result.model,
        text: result.text,
        fallbackUsed: result.fallbackUsed,
        usage: result.usage
      });
    } catch (error) {
      return sendJson(res, error.status || 500, {
        error: error.code || "chat_request_failed",
        message: error.message,
        ...(error.failures ? { failures: error.failures } : {})
      });
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("allow", "GET, HEAD");
    return sendJson(res, 405, { error: "method_not_allowed" });
  }

  return serveStatic(req, res, url.pathname);
});

server.listen(config.port, config.host, () => {
  console.log(`Sculta Studio foundation listening on http://${config.host}:${config.port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
