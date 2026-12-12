import { createGeminiProvider } from "./providers/gemini.mjs";
import { createOpenAICompatibleProvider } from "./providers/openai-compatible.mjs";

const providers = [
  createGeminiProvider({
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash"
  }),
  createOpenAICompatibleProvider({
    name: "groq",
    baseUrl: "https://api.groq.com/openai/v1",
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || ""
  }),
  createOpenAICompatibleProvider({
    name: "openrouter",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    model: process.env.OPENROUTER_MODEL || ""
  })
];

const order = (process.env.AI_PROVIDER_ORDER || "gemini,groq,openrouter")
  .split(",")
  .map((name) => name.trim().toLowerCase())
  .filter(Boolean);

const retryableStatuses = new Set([408, 409, 425, 429, 500, 502, 503, 504]);

export function getProviderStatus() {
  return order.map((name) => {
    const provider = providers.find((item) => item.name === name);
    return {
      name,
      configured: Boolean(provider?.configured),
      model: provider?.configured ? provider.model : null
    };
  });
}

export async function generateAssistantReply(messages) {
  const configured = order
    .map((name) => providers.find((item) => item.name === name))
    .filter((provider) => provider?.configured);

  if (!configured.length) {
    const error = new Error("No AI provider is configured. Add a server-side API key and model.");
    error.status = 503;
    error.code = "NO_PROVIDER_CONFIGURED";
    throw error;
  }

  const failures = [];
  for (const provider of configured) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const result = await provider.generate(messages, { signal: controller.signal });
      return { ...result, fallbackUsed: failures.length > 0 };
    } catch (error) {
      failures.push({
        provider: provider.name,
        status: error.status || null,
        message: error.name === "AbortError" ? "Provider timed out" : error.message
      });

      const shouldFallback = !error.status || retryableStatuses.has(error.status);
      if (!shouldFallback) break;
    } finally {
      clearTimeout(timeout);
    }
  }

  const error = new Error("All configured AI providers failed.");
  error.status = 502;
  error.code = "AI_PROVIDERS_FAILED";
  error.failures = failures;
  throw error;
}
