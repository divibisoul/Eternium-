type OllamaMessage = {
  role: string;
  content: string;
};

type OllamaPayload = {
  text?: string;
  model?: string;
  system?: string;
  messages?: OllamaMessage[];
  temperature?: number;
};

function baseUrl(): string {
  const value = String(process.env.OLLAMA_BASE_URL ?? '').trim().replace(/\/$/, '');
  if (!value) throw new Error('OLLAMA_BASE_URL_NOT_CONFIGURED');
  return value;
}

function normalizeMessages(payload: OllamaPayload): OllamaMessage[] {
  if (Array.isArray(payload.messages) && payload.messages.length > 0) {
    return payload.messages
      .filter(message => typeof message?.role === 'string' && typeof message?.content === 'string')
      .map(message => ({ role: message.role, content: message.content }));
  }
  const text = String(payload.text ?? '').trim();
  if (!text) throw new Error('OLLAMA_TEXT_REQUIRED');
  const messages: OllamaMessage[] = [];
  if (String(payload.system ?? '').trim()) messages.push({ role: 'system', content: String(payload.system).trim() });
  messages.push({ role: 'user', content: text });
  return messages;
}

// Existing Ollama-compatible route, optional strict local-only execution.
// The legacy/default configuration remains unchanged.
export function strictLocalOllama(): boolean {
  return process.env.N02_OLLAMA_LOCAL_ONLY === 'true';
}
function verifiedLocalConfig(): boolean {
  return process.env.OLLAMA_BASE_URL === 'http://127.0.0.1:19890'
    && process.env.OLLAMA_MODEL === 'local-qwen'
    && Buffer.byteLength(process.env.N02_LOCAL_MODEL_TOKEN ?? '', 'utf8') >= 16
    && Buffer.byteLength(process.env.SOUL_MESH_HMAC_SECRET?.trim() ?? '', 'utf8') >= 32
    && !['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'].some(k => Boolean(process.env[k]))
    && process.env.NODE_USE_ENV_PROXY !== '1';
}
let localBusy = false;
async function strictLocalGenerate(payload: OllamaPayload) {
  if (!verifiedLocalConfig()) throw new Error('LOCAL_OLLAMA_CONFIG_INVALID');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)
      || Object.keys(payload).some(k => k !== 'text')
      || typeof payload.text !== 'string' || !payload.text.trim()
      || Buffer.byteLength(payload.text, 'utf8') > 2048) {
    throw new Error('LOCAL_OLLAMA_INPUT_INVALID');
  }
  if (localBusy) throw new Error('LOCAL_OLLAMA_BUSY');
  localBusy = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch('http://127.0.0.1:19890/v1/chat/completions', {
      method: 'POST', redirect: 'error',
      headers: { 'content-type': 'application/json', accept: 'application/json',
        authorization: 'Bearer ' + process.env.N02_LOCAL_MODEL_TOKEN },
      body: JSON.stringify({ model: 'local-qwen', messages: [{role:'user',content:payload.text.trim()}],
        temperature: 0, max_tokens: 64, stream: false }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('LOCAL_OLLAMA_HTTP_' + response.status);
    // Bound the response stream instead of trusting a Content-Length from the server.
    if (!response.body) throw new Error('LOCAL_OLLAMA_EMPTY_RESPONSE');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let count = 0;
    try {
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        count += value.byteLength;
        if (count > 16384) throw new Error('LOCAL_OLLAMA_RESPONSE_BOUND');
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const text = data?.choices?.[0]?.message?.content;
    const usage = data?.usage;
    if (typeof text !== 'string' || !text.trim()
        || !Number.isSafeInteger(usage?.prompt_tokens) || usage.prompt_tokens < 1 || usage.prompt_tokens > 4096
        || !Number.isSafeInteger(usage?.completion_tokens) || usage.completion_tokens < 1 || usage.completion_tokens > 64
        || usage.total_tokens !== usage.prompt_tokens + usage.completion_tokens) {
      throw new Error('LOCAL_OLLAMA_RECEIPT_INVALID');
    }
    return { nucleus:'N02', provider:'ollama-compatible-local', model:'local-qwen', text:text.trim(),
      usage:{prompt_tokens:usage.prompt_tokens,completion_tokens:usage.completion_tokens,total_tokens:usage.total_tokens},
      scope:'BOUNDED_LOOPBACK_TEXT_INFERENCE', paidApi:false, externalTools:0 };
  } finally { clearTimeout(timer); localBusy = false; }
}

export function ollamaConfigured(): boolean {
  return strictLocalOllama() ? verifiedLocalConfig() : Boolean(String(process.env.OLLAMA_BASE_URL ?? '').trim());
}

export async function generateWithOllama(payload: OllamaPayload) {
  if (strictLocalOllama()) return strictLocalGenerate(payload);
  const model = String(payload.model ?? process.env.OLLAMA_MODEL ?? '').trim();
  if (!model) throw new Error('OLLAMA_MODEL_NOT_CONFIGURED');

  const controller = new AbortController();
  const timeoutMs = Number(process.env.OLLAMA_REQUEST_TIMEOUT_MS ?? 30000);
  const timer = setTimeout(() => controller.abort(), Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 30000);
  try {
    const response = await fetch(`${baseUrl()}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        model,
        messages: normalizeMessages(payload),
        temperature: typeof payload.temperature === 'number' ? payload.temperature : undefined,
        stream: false,
      }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`OLLAMA_HTTP_${response.status}`);
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new Error('OLLAMA_EMPTY_RESPONSE');
    return {
      nucleus: 'N02',
      provider: 'ollama',
      model,
      text: text.trim(),
      usage: data?.usage ?? undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}
