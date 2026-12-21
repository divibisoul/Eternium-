const encoder = new TextEncoder();

function compareUtf8(left: string, right: string): number {
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return a.length - b.length;
}

function goString(value: string): string {
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error('N02_GO_JSON_STRING_INVALID');
  return encoded
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function goNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error('N02_GO_JSON_NUMBER_INVALID');
  return Object.is(value, -0) ? '-0' : JSON.stringify(value);
}

/** Mirrors encoding/json for JSON values decoded into map[string]any. */
export function canonicalGoJson(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return goString(value);
  if (typeof value === 'number') return goNumber(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return `[${value.map(item => item === undefined ? 'null' : canonicalGoJson(item)).join(',')}]`;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).filter(key => record[key] !== undefined).sort(compareUtf8);
    return `{${keys.map(key => `${goString(key)}:${canonicalGoJson(record[key])}`).join(',')}}`;
  }
  throw new Error('N02_GO_JSON_VALUE_UNSUPPORTED');
}

export function canonicalGoInt64(value: number): string {
  if (!Number.isSafeInteger(value)) throw new Error('N02_GO_INT64_OUT_OF_RANGE');
  return String(value);
}

/** Preserves the exact field order declared by a Go struct. */
export function canonicalGoStruct(
  fields: ReadonlyArray<readonly [string, unknown]>,
  int64Fields: readonly string[] = [],
): string {
  return `{${fields.map(([key, value]) => {
    const encoded = int64Fields.includes(key)
      ? canonicalGoInt64(value as number)
      : canonicalGoJson(value);
    return `${goString(key)}:${encoded}`;
  }).join(',')}}`;
}

export function canonicalModernMeshRequest(message: {
  protocol: string;
  contractVersion: string;
  id: string;
  correlationId: string;
  source: string;
  target: string;
  kind: string;
  capability?: string;
  payload: unknown;
  timestamp: number;
  meta?: Record<string, unknown>;
}, nonce: string): string {
  const meta = message.meta ?? null;
  return canonicalGoStruct([
    ['protocol', message.protocol],
    ['contractVersion', message.contractVersion],
    ['id', message.id],
    ['correlationId', message.correlationId],
    ['source', message.source],
    ['target', message.target],
    ['kind', message.kind],
    ['capability', typeof message.capability === 'string' ? message.capability.trim() : ''],
    ['payload', message.payload],
    ['timestamp', message.timestamp],
    ['transport', message.meta?.transport ?? null],
    ['meta', meta],
    ['nonce', nonce],
  ], ['timestamp']);
}

export function canonicalLegacyMeshEnvelope(message: {
  version?: string;
  contractVersion: string;
  messageId: string;
  source: string;
  target: string;
  timestamp: number;
  nonce: string;
  correlationId: string;
  type: string;
  ttl?: number;
  payload: unknown;
  operation?: string;
  metadata?: Record<string, string>;
}): string {
  const fields: Array<readonly [string, unknown]> = [
    ['version', message.version ?? '1.0'],
    ['contractVersion', message.contractVersion],
    ['messageId', message.messageId],
    ['source', message.source],
    ['target', message.target],
    ['timestamp', message.timestamp],
    ['nonce', message.nonce],
    ['correlationId', message.correlationId],
    ['type', message.type],
  ];
  if (message.ttl !== undefined) fields.push(['ttl', message.ttl]);
  fields.push(['payload', message.payload]);
  if (message.operation) fields.push(['operation', message.operation]);
  if (message.metadata && Object.keys(message.metadata).length > 0) fields.push(['metadata', message.metadata]);
  return canonicalGoStruct(fields, ['timestamp', ...(message.ttl === undefined ? [] : ['ttl'])]);
}

export function canonicalLegacyMeshResponse(response: {
  contractVersion: string;
  id: string;
  source: string;
  target: string;
  timestamp: number;
  correlationId: string;
  kind: string;
  capability?: string;
  payload?: unknown;
}, nonce: string): string {
  return canonicalLegacyMeshEnvelope({
    version: '1.0',
    contractVersion: response.contractVersion,
    messageId: response.id,
    source: response.source,
    target: response.target,
    timestamp: response.timestamp,
    nonce,
    correlationId: response.correlationId,
    type: response.kind === 'error' ? 'ERROR' : 'TASK_RESULT',
    payload: {
      capability: response.capability ?? '',
      payload: response.payload ?? {},
    },
  });
}
