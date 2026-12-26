import test from 'node:test';
import assert from 'node:assert/strict';
import { createN02AIProviderBridge, setN02GeminiProviderOverrideForTests } from './N02AIProviderBridge';

function message(capability: string, payload: Record<string, unknown>, correlationId: string) {
  return {
    source: 'N07',
    target: 'N02',
    capability,
    correlationId,
    payload,
  } as any;
}

test('5 Gemini-backed N02 core routes execute with a deterministic provider stub', async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const providerCalls: Array<{ kind: string; correlationId?: string }> = [];
  const restore = setN02GeminiProviderOverrideForTests({
    processUserDirective: async (...args: any[]) => {
      providerCalls.push({ kind: 'generate' });
      return { text: 'stubbed core response', candidates: [] };
    },
    transcribeAudio: async (_audioBase64, _mimeType) => {
      providerCalls.push({ kind: 'transcribe' });
      return 'transcribed test audio';
    },
  });

  try {
    const bridge = createN02AIProviderBridge();
    const cases: Array<[string, Record<string, unknown>]> = [
      ['acai', { audioBase64: 'ZGF0YQ==', mimeType: 'audio/wav' }],
      ['mpvs', { text: 'bounded multimodal perception test' }],
      ['neural_forge', { text: 'bounded neural synthesis test' }],
      ['asc', { text: 'bounded autonomous systems test' }],
      ['einstein_code', { text: 'bounded code reasoning test' }],
    ];

    for (const [capability, payload] of cases) {
      const correlationId = 'core-stub-' + capability;
      const handler = bridge[capability];
      assert.equal(typeof handler, 'function', capability + ' handler registered');
      const result = await handler(message(capability, payload, correlationId)) as any;
      assert.equal(result.nucleus, 'N02', capability + ' nucleus');
      assert.equal(result.capability, capability, capability + ' capability');
      assert.equal(result.correlationId, correlationId, capability + ' correlation');
      assert.equal(typeof result.text, 'string', capability + ' response text');
      if (capability === 'acai') assert.equal(result.transcript, 'transcribed test audio');
    }

    assert.equal(providerCalls.filter(call => call.kind === 'transcribe').length, 1);
    assert.equal(providerCalls.filter(call => call.kind === 'generate').length, 5);
  } finally {
    restore();
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test('3 local N02 cognitive routes execute the real local pipeline', async () => {
  const bridge = createN02AIProviderBridge();
  const cases: Array<[string, string]> = [
    ['neural.bnc_v2', 'BNCv2 bounded signal input'],
    ['cognitive.csae', 'CSAE bounded planning input'],
    ['resource.dcrs', 'DCRS bounded allocation input'],
  ];

  for (const [capability, text] of cases) {
    const correlationId = 'core-local-' + capability;
    const handler = bridge[capability];
    assert.equal(typeof handler, 'function', capability + ' handler registered');
    const result = await handler(message(capability, { text }, correlationId)) as any;
    assert.ok(result && typeof result === 'object', capability + ' result object');
    assert.ok(Object.keys(result).length > 0, capability + ' non-empty local result');
    if (capability === 'neural.bnc_v2') {
      assert.ok('bnc' in result && 'csae' in result && 'dcrs' in result);
    }
  }
});
