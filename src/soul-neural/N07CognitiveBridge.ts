import { canonicalLegacyMeshEnvelope } from '../soul-mesh/GoCanonicalJson';

export type CognitiveRequest = { payload: number[]; operation?: string; correlationId?: string; deadlineMs?: number };
export type CognitiveResponse = { traceId: string; correlationId: string; payload?: number[]; data?: unknown; status?: string };

const CONTRACT = '1.1.0';
const VERSION = '1.0';

const id = (prefix: string): string => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')}`;
};

async function sign(envelope: Record<string, unknown>, secret: string): Promise<string> {
  if (new TextEncoder().encode(secret).byteLength < 32) throw new Error('SOUL_MESH_HMAC_SECRET must contain at least 32 bytes');
  const unsigned = { ...envelope };
  delete unsigned.hmac;
  const canonical = canonicalLegacyMeshEnvelope(unsigned as {
    version?: string; contractVersion: string; messageId: string; source: string; target: string;
    timestamp: number; nonce: string; correlationId: string; type: string; payload: unknown;
    ttl?: number; operation?: string; metadata?: Record<string, string>;
  });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(signature), value => value.toString(16).padStart(2, '0')).join('');
}

export class N07CognitiveBridge {
  constructor(private readonly url: string, private readonly secret: string) {}

  async execute(request: CognitiveRequest): Promise<CognitiveResponse> {
    if (request.payload.length === 0 || request.payload.some(value => !Number.isFinite(value))) {
      throw new Error('cognitive payload must contain finite numbers');
    }
    const correlationId = request.correlationId || id('corr');
    const envelope: Record<string, unknown> = {
      version: VERSION,
      contractVersion: CONTRACT,
      messageId: id('msg'),
      source: 'N02',
      target: 'N07',
      timestamp: Date.now(),
      nonce: id('nonce'),
      correlationId,
      type: 'CAPABILITY_REQUEST',
      payload: { capability: 'cognitive.execute', payload: { values: request.payload, operation: request.operation || 'identity' } },
    };
    envelope.hmac = await sign(envelope, this.secret);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(1, request.deadlineMs ?? 15000));
    try {
      const response = await fetch(`${this.url.replace(/\/$/, '')}/api/soul-mesh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-soul-contract-version': CONTRACT, 'x-soul-correlation-id': correlationId },
        body: JSON.stringify(envelope),
        signal: controller.signal,
      });
      const body = await response.json() as Record<string, any>;
      if (!response.ok) throw new Error(String(body.error ?? `N07 Mesh request failed: ${response.status}`));
      if (String(body.correlationId) !== correlationId) throw new Error('N07 correlation mismatch');
      const nonce = response.headers.get('x-soul-mesh-nonce')?.trim() || String(body.nonce ?? '');
      const hmacValue = response.headers.get('x-soul-mesh-hmac')?.trim() || String(body.hmac ?? '');
      if (!nonce || !/^[0-9a-f]{64}$/i.test(hmacValue)) throw new Error('N07 response HMAC headers are missing or invalid');
      const canonical = canonicalLegacyMeshResponse({
        contractVersion: String(body.contractVersion ?? CONTRACT),
        id: String(body.id ?? body.messageId ?? ''),
        source: String(body.source ?? 'N07'),
        target: String(body.target ?? 'N02'),
        timestamp: Number(body.timestamp ?? 0),
        correlationId: String(body.correlationId ?? ''),
        kind: String(body.kind ?? 'response'),
        capability: String(body.capability ?? ''),
        payload: body.payload ?? {},
      }, nonce);
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(this.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
      const signature = Uint8Array.from(hmacValue.match(/.{2}/g) ?? [], byte => Number.parseInt(byte, 16));
      const verified = await crypto.subtle.verify('HMAC', key, signature, new TextEncoder().encode(canonical));
      if (!verified) throw new Error('N07 response HMAC verification failed');
      return {
        traceId: String(body.id ?? body.messageId ?? envelope.messageId),
        correlationId,
        payload: Array.isArray(body.payload?.values) ? body.payload.values.map(Number) : undefined,
        data: body.payload,
        status: String(body.payload?.status ?? 'ok'),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
