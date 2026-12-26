import test from 'node:test';
import assert from 'node:assert/strict';
import handler from './capabilities';
import { getN02CapabilityEvidence } from '../src/soul-mesh/N02CapabilityReadiness';

test('capability endpoint reports handler, provider, auth, test and E2E evidence separately', () => {
  const keys = ['NODE_ENV', 'SOUL_MESH_HMAC_SECRET', 'SOUL_MESH_TOKEN', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'API_KEY'];
  const before = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    process.env.NODE_ENV = 'production';
    process.env.SOUL_MESH_HMAC_SECRET = 'h'.repeat(32);
    process.env.GEMINI_API_KEY = 'test-key';
    delete process.env.SOUL_MESH_TOKEN;

    let code = 0;
    let body: any = null;
    const res: any = {
      setHeader() { return this; },
      status(value: number) { code = value; return this; },
      json(value: unknown) { body = value; return this; },
    };
    handler({ method: 'GET' } as any, res);

    assert.equal(code, 200);
    const arhd = body.capabilities.find((x: any) => x.id === 'cot_arhd');
    const csae = body.capabilities.find((x: any) => x.id === 'cognitive.csae');
    const autonomous = body.capabilities.find((x: any) => x.id === 'autonomous_embodiment');
    const internal = body.capabilities.find((x: any) => x.id === 'ai.generate');
    const legacyArhd = getN02CapabilityEvidence('cot_arhd');

    assert.ok(legacyArhd, 'ARHD remains in the historical evidence ledger');
    assert.equal(legacyArhd.provider, 'LOCAL_DETERMINISTIC');
    assert.equal(arhd.status, 'AVAILABLE');
    assert.equal(arhd.readiness.handlerRegistered, true);
    assert.equal(arhd.readiness.provider, 'LOCAL_DETERMINISTIC');
    assert.equal(arhd.readiness.behaviorTested, true);
    assert.equal(arhd.readiness.e2eValidated, false);

    assert.equal(csae.status, 'AVAILABLE');
    assert.equal(csae.readiness.provider, 'LOCAL_COGNITIVE_PIPELINE');
    assert.equal(csae.readiness.behaviorTest, 'DIRECT_BEHAVIOR');
    assert.equal(csae.readiness.behaviorTested, true);
    assert.equal(csae.readiness.e2eValidated, false);

    assert.equal(autonomous.status, 'DEGRADED');
    assert.equal(autonomous.readiness.handlerRegistered, true);
    assert.equal(autonomous.readiness.provider, 'GEMINI');
    assert.equal(autonomous.readiness.providerConfigured, true);
    assert.equal(autonomous.readiness.providerConnection, 'NOT_PROBED');
    assert.equal(autonomous.readiness.authMode, 'HMAC_CONFIGURED');
    assert.equal(autonomous.readiness.behaviorTest, 'STUBBED_PROVIDER_BEHAVIOR');
    assert.equal(autonomous.readiness.behaviorTested, true);
    assert.ok(autonomous.readiness.reasons.includes('PROVIDER_CONNECTION_NOT_VERIFIED'));
    assert.equal(autonomous.readiness.upstreamIntegrated, false);

    assert.equal(internal.status, 'DEGRADED');
    assert.equal(internal.readiness.provider, 'UNMAPPED');
  } finally {
    for (const key of keys) {
      if (before[key] === undefined) delete process.env[key];
      else process.env[key] = before[key]!;
    }
  }
});
