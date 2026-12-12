export function createGeminiProvider({ apiKey, model }) {
  return {
    name: "gemini",
    model,
    configured: Boolean(apiKey && model),
    async generate(messages, { signal } = {}) {
      if (!apiKey || !model) throw new Error("gemini is not configured");

      const contents = messages
        .filter((item) => item.role !== "system")
        .map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: String(item.content ?? "") }]
        }));

      const systemText = messages
        .filter((item) => item.role === "system")
        .map((item) => String(item.content ?? ""))
        .join("\n");

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
            contents,
            generationConfig: { temperature: 0.4 }
          }),
          signal
        }
      );

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(payload?.error?.message || `gemini request failed (${response.status})`);
        error.status = response.status;
        error.provider = "gemini";
        throw error;
      }

      const candidate = payload?.candidates?.[0];
      const text = (candidate?.content?.parts || [])
        .map((part) => part.text || "")
        .join("");

      return {
        provider: "gemini",
        model,
        text,
        finishReason: candidate?.finishReason || null,
        usage: payload?.usageMetadata || null
      };
    }
  };
}
