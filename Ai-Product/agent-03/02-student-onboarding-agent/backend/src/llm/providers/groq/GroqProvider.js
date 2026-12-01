const { LLMProvider, LLMProviderError } = require('../../LLMProvider');

const DEFAULT_GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const BACKUP_KEYS = (process.env.SOA_GROQ_BACKUP_KEYS || process.env.GROQ_API_KEY || '')
  .split(',')
  .map((k) => k.trim())
  .filter(Boolean);
const FALLBACK_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'];

class GroqProvider extends LLMProvider {
  constructor({ apiKey, model = 'openai/gpt-oss-120b', url = DEFAULT_GROQ_URL, fetchImpl = globalThis.fetch, maxTokens = 4096 } = {}) {
    super('groq');
    if (typeof apiKey !== 'string' || apiKey.trim() === '') throw new TypeError('GroqProvider requires an API key.');
    if (typeof fetchImpl !== 'function') throw new TypeError('GroqProvider requires fetch (Node 18+).');
    this.model = model;
    this.url = url;
    this.maxTokens = maxTokens;
    Object.defineProperty(this, 'apiKey', { value: apiKey, enumerable: false });
    Object.defineProperty(this, 'fetchImpl', { value: fetchImpl, enumerable: false });
  }

  async generate(prompt, { temperature, signal } = {}) {
    if (typeof prompt !== 'string' || prompt === '') throw new TypeError('generate() needs a prompt.');

    const keysToTry = Array.from(new Set([this.apiKey, ...BACKUP_KEYS].filter(Boolean)));
    const modelsToTry = Array.from(new Set([this.model, ...FALLBACK_MODELS].filter(Boolean)));

    let lastError = null;

    for (const key of keysToTry) {
      for (const currentModel of modelsToTry) {
        try {
          const response = await this.fetchImpl(this.url, {
            method: 'POST',
            headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: currentModel,
              messages: [{ role: 'user', content: prompt }],
              temperature: typeof temperature === 'number' ? temperature : 0,
              max_tokens: this.maxTokens,
              stream: false,
              response_format: { type: 'json_object' },
            }),
            signal,
          });

          if (!response.ok) {
            await response.text().catch(() => '');
            if (response.status === 429 || (response.status >= 400 && response.status < 500)) {
              lastError = new LLMProviderError(`The Groq API returned HTTP ${response.status}.`, { code: 'HTTP_ERROR', status: response.status });
              continue; // try next model or key
            }
            throw new LLMProviderError(`The Groq API returned HTTP ${response.status}.`, { code: 'HTTP_ERROR', status: response.status });
          }

          let body;
          try {
            body = await response.json();
          } catch {
            continue;
          }

          const content = body?.choices?.[0]?.message?.content;
          if (typeof content !== 'string' || content === '') {
            continue;
          }
          return content;
        } catch (err) {
          if (err && err.name === 'AbortError') throw err;
          lastError = err;
        }
      }
    }

    if (lastError instanceof LLMProviderError) throw lastError;
    throw new LLMProviderError('Could not reach the Groq API.', { code: 'NETWORK_ERROR' });
  }
}

module.exports = { GroqProvider };
