// [standalone audit] The Groq provider (added in LMS commit e86611d) had no tests. FAKE fetch only: no network, no key.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { GroqProvider } = require('../src/llm/providers/groq/GroqProvider');
const { createLLMProvider } = require('../src/llm/createLLMProvider');
const { loadLlmConfig } = require('../src/config');

const KEY = 'gsk_' + 'K'.repeat(40); // synthetic
function fakeFetch(respond) {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, init }); return respond(url, init); };
  fn.calls = calls;
  return fn;
}
const reply = (status, body, text = '') => ({ ok: status >= 200 && status < 300, status, json: async () => { if (body === undefined) throw new SyntaxError('bad'); return body; }, text: async () => text });
const chat = (content) => reply(200, { choices: [{ message: { content } }] });
async function errorOf(p) { try { await p; } catch (e) { return e; } assert.fail('expected an error'); }

describe('GroqProvider', () => {
  it('sends a JSON-mode chat request with the key only in the Authorization header', async () => {
    const fetch = fakeFetch(() => chat('{"mappings":[]}'));
    const p = new GroqProvider({ apiKey: KEY, fetchImpl: fetch });
    assert.equal(await p.generate('map these columns'), '{"mappings":[]}');
    const { url, init } = fetch.calls[0];
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(init.headers.Authorization, `Bearer ${KEY}`);
    const body = JSON.parse(init.body);
    assert.deepEqual([body.model, body.temperature, body.response_format.type, body.stream], ['openai/gpt-oss-120b', 0, 'json_object', false]);
    assert.equal(JSON.stringify(p).includes(KEY), false, 'key not serialized');
  });

  it('HTTP errors carry the status only, never the response body', async () => {
    for (const status of [400, 401, 429, 500]) {
      const err = await errorOf(new GroqProvider({ apiKey: KEY, fetchImpl: fakeFetch(() => reply(status, {}, `echo ${KEY} secret-body`)) }).generate('x'));
      assert.deepEqual([err.name, err.code, err.status], ['LLMProviderError', 'HTTP_ERROR', status]);
      assert.equal(err.message.includes('secret-body') || err.message.includes(KEY), false);
    }
  });

  it('non-JSON -> BAD_RESPONSE, no text -> EMPTY_RESPONSE, unreachable -> NETWORK_ERROR, abort passes through', async () => {
    assert.equal((await errorOf(new GroqProvider({ apiKey: KEY, fetchImpl: fakeFetch(() => reply(200, undefined)) }).generate('x'))).code, 'BAD_RESPONSE');
    assert.equal((await errorOf(new GroqProvider({ apiKey: KEY, fetchImpl: fakeFetch(() => reply(200, { choices: [] })) }).generate('x'))).code, 'EMPTY_RESPONSE');
    assert.equal((await errorOf(new GroqProvider({ apiKey: KEY, fetchImpl: async () => { throw new TypeError('fetch failed'); } }).generate('x'))).code, 'NETWORK_ERROR');
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    assert.equal((await errorOf(new GroqProvider({ apiKey: KEY, fetchImpl: async () => { throw abort; } }).generate('x'))).name, 'AbortError');
  });

  it('createLLMProvider: groq needs GROQ_API_KEY (or SOA_GROQ_API_KEY); the model defaults', () => {
    assert.equal(createLLMProvider(loadLlmConfig({ SOA_LLM_PROVIDER: 'groq' })).provider, null);
    const { provider } = createLLMProvider(loadLlmConfig({ SOA_LLM_PROVIDER: 'groq', GROQ_API_KEY: KEY }));
    assert.deepEqual([provider.name, provider.model], ['groq', 'openai/gpt-oss-120b']);
  });
});
