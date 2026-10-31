// Intentional direct-provider integration: use the owner's supplied keys.
// No secrets or arbitrary provider URLs are accepted from the browser.
const definitions = {
  groq: { label: 'Groq · GPT-OSS', key: 'GROQ_API_KEY', model: 'openai/gpt-oss-120b', baseURL: 'https://api.groq.com/openai/v1' },
  openrouter: { label: 'OpenRouter · Free router', key: 'OPENROUTER_API_KEY', model: 'openrouter/free', baseURL: 'https://openrouter.ai/api/v1' },
  mistral: { label: 'Mistral Small', key: 'MISTRAL_API_KEY', model: 'mistral-small-latest', baseURL: 'https://api.mistral.ai/v1' },
  cloudflare: { label: 'Cloudflare · Llama 3.3', key: 'CLOUDFLARE_API_TOKEN', model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' },
  google: { label: 'Google · Gemini Flash Lite', key: 'GOOGLE_API_KEY', model: 'gemini-3.5-flash-lite' }
};
function catalog() {
  return Object.entries(definitions).map(([id, d]) => ({ id, label: d.label, model: process.env[id.toUpperCase() + '_MODEL'] || d.model, configured: Boolean(process.env[d.key] && (id !== 'cloudflare' || process.env.CLOUDFLARE_ACCOUNT_ID)) }));
}
function mask(text) {
  return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[EMAIL REDACTED]').replace(/\b\d{5}-\d{7}-\d\b/g, '[CNIC REDACTED]').replace(/(?:\+92|0)3\d{2}[- ]?\d{7}\b/g, '[PHONE REDACTED]');
}
function safeError(error) {
  const status = Number(error.statusCode || error.cause?.statusCode || 0);
  if (status === 401 || status === 403) return 'Provider rejected credentials or permissions.';
  if (status === 429) return 'Provider quota or rate limit reached.';
  if (status === 402) return 'Provider requires credits.';
  if (status === 400 || status === 404) return 'Provider rejected the model, account, or request configuration.';
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'Provider response timed out.';
  return 'Provider unavailable. Check its credentials, model access, and network connection.';
}
async function generate(id, messages, options = {}) {
  const d = definitions[id];
  const entry = catalog().find(x => x.id === id);
  if (!d || !entry.configured) return { provider: id, ok: false, error: 'Provider is not configured.' };
  const started = Date.now();
  try {
    const { generateText } = await import('ai');
    let model;
    if (id === 'google') {
      const { createGoogleGenerativeAI } = await import('@ai-sdk/google');
      model = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_API_KEY })(entry.model);
    } else {
      const { createOpenAICompatible } = await import('@ai-sdk/openai-compatible');
      const baseURL = id === 'cloudflare' ? `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)}/ai/v1` : d.baseURL;
      model = createOpenAICompatible({ name: id, baseURL, apiKey: process.env[d.key] }).chatModel(entry.model);
    }
    const result = await generateText({ model, messages, maxOutputTokens: options.maxOutputTokens || 1200, maxRetries: 0, abortSignal: AbortSignal.timeout(40000) });
    if (!result.text?.trim()) return { provider: id, model: entry.model, ok: false, error: 'Provider returned no text.', latencyMs: Date.now() - started };
    return { provider: id, model: entry.model, ok: true, text: result.text, latencyMs: Date.now() - started, tokens: result.usage?.totalTokens || null };
  } catch (error) {
    if (process.env.PROVIDER_DIAGNOSTICS === '1') {
      let detail = String(error.responseBody || error.message || 'Unknown error');
      for (const [key, value] of Object.entries(process.env)) {
        if (value && /KEY|TOKEN|MONGODB_URI/i.test(key)) detail = detail.split(value).join('[REDACTED]');
      }
      console.error(JSON.stringify({ provider: id, status: error.statusCode, detail: detail.slice(0, 1200) }));
    }
    return { provider: id, model: entry.model, ok: false, error: safeError(error), latencyMs: Date.now() - started };
  }
}
function routingOrder(text) {
  // Explicit task heuristic, not a learned quality or cost estimate.
  return /code|debug|function|algorithm/i.test(text) ? ['mistral', 'groq', 'google', 'openrouter', 'cloudflare'] : ['groq', 'google', 'mistral', 'openrouter', 'cloudflare'];
}
async function chat(provider, messages) {
  if (provider !== 'adaptive') return generate(provider, messages);
  const attempts = [];
  for (const id of routingOrder(messages.at(-1).content)) {
    if (!catalog().find(p => p.id === id).configured) continue;
    const answer = await generate(id, messages);
    attempts.push({ provider: id, ok: answer.ok, error: answer.error });
    if (answer.ok) return { ...answer, routing: 'Task heuristic with availability fallback', attempts };
    // Bound total fan-out and spend on a failed request.
    if (attempts.length >= 2) break;
  }
  return { ok: false, error: 'No selected provider completed the request.', attempts };
}
module.exports = { catalog, generate, chat, mask, safeError };
