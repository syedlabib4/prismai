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
const mask = require('../dist/privacy.js');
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
  const selection=id;
  const entry=(await modelCatalog()).find(x=>x.id===selection);
  id=entry?.provider||id;
  const d = definitions[id];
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
    const result = await generateText({ model, ...sdkPrompt(messages), maxOutputTokens: options.maxOutputTokens || 1200, maxRetries: 0, abortSignal: AbortSignal.timeout(40000) });
    const answer={selection,provider:id,model:entry.model,ok:Boolean(result.text?.trim()),text:result.text,latencyMs:Date.now()-started,tokens:result.usage?.totalTokens||null};
    if(!answer.ok)answer.error='Provider returned no text.';
    answer.estimatedCostUSD=await require('./model-catalog.cjs').record(answer,result.usage,entry.pricing);
    return answer;
  } catch (error) {
    if (process.env.PROVIDER_DIAGNOSTICS === '1') {
      let detail = String(error.responseBody || error.message || 'Unknown error');
      for (const [key, value] of Object.entries(process.env)) {
        if (value && /KEY|TOKEN|MONGODB_URI/i.test(key)) detail = detail.split(value).join('[REDACTED]');
      }
      console.error(JSON.stringify({ provider: id, status: error.statusCode, detail: detail.slice(0, 1200) }));
    }
    const answer={selection,provider:id,model:entry.model,ok:false,error:safeError(error),latencyMs:Date.now()-started};
    await require('./model-catalog.cjs').record(answer);
    return answer;
  }
}
function routingOrder(text) {
  // Explicit task heuristic, not a learned quality or cost estimate.
  return /code|debug|function|algorithm/i.test(text) ? ['mistral', 'groq', 'google', 'openrouter', 'cloudflare'] : ['groq', 'google', 'mistral', 'openrouter', 'cloudflare'];
}
async function chat(provider, messages) {
  if (provider !== 'adaptive') return generate(provider, messages);
  const attempts = [];
  const models=await modelCatalog(),taskOrder=routingOrder(messages.at(-1).content);
  const order=[...taskOrder,...models.filter(m=>!taskOrder.includes(m.id)).map(m=>m.id)];
  for (const id of await require('./model-catalog.cjs').rank(order,messages.at(-1).content,models)) {
    if (!models.find(p => p.id === id)?.configured) continue;
    const answer = await generate(id, messages);
    attempts.push({ provider: id, ok: answer.ok, error: answer.error });
    if (answer.ok) return { ...answer, routing: 'Weighted task prior, smoothed observed completion success, latency, and known catalog cost estimates, with availability fallback. Accuracy is evaluated separately; unknown prices are not treated as free.', attempts };
    // Bound total fan-out and spend on a failed request.
    if (attempts.length >= 2) break;
  }
  return { ok: false, error: 'No selected provider completed the request.', attempts };
}
async function modelCatalog(){return require('./model-catalog.cjs').discover(definitions)}
// AI SDK 7 requires instructions separately from conversation messages.
function sdkPrompt(messages) {
  const instructions=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
  return { ...(instructions?{instructions}:{}), messages:messages.filter(m=>m.role!=='system') };
}
module.exports = { catalog, modelCatalog, generate, chat, mask, safeError, sdkPrompt };
