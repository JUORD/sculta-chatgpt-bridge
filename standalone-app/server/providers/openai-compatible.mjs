export function createOpenAICompatibleProvider({ name, baseUrl, apiKey, model }) {
  return {
    name,
    model,
    configured: Boolean(apiKey && model),
    async generate(messages, { signal } = {}) {
      if (!apiKey || !model) throw new Error(`${name} is not configured`);

      const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "authorization": `Bearer ${apiKey}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({ model, messages }),
        signal
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(payload?.error?.message || `${name} request failed (${response.status})`);
        error.status = response.status;
        error.provider = name;
        throw error;
      }

      const choice = payload?.choices?.[0];
      return {
        provider: name,
        model: payload?.model || model,
        text: choice?.message?.content || "",
        finishReason: choice?.finish_reason || null,
        usage: payload?.usage || null
      };
    }
  };
}
