import test from 'node:test';
import assert from 'node:assert/strict';
import { n02CapabilityRuntime } from './N02CapabilityRuntime';
import { getN02CapabilityCatalog } from './N02CapabilityCatalog';
import {
  N02_CAPABILITY_EVIDENCE,
  evaluateN02CapabilityReadiness,
  getN02CapabilityEvidence,
  getN02ProviderReadiness,
} from './N02CapabilityReadiness';

test('N02 evidence manifest preserves the historical 8/21 split without calling registration validation', () => {
  assert.equal(N02_CAPABILITY_EVIDENCE.length, 29);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.historical_bucket === 'CORE_8').length, 8);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.historical_bucket === 'EXTERNAL_21').length, 21);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.provider === 'GEMINI').length, 24);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.provider !== 'GEMINI').length, 5);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.behavior_test === 'DIRECT_BEHAVIOR').length, 5);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.behavior_test === 'STUBBED_PROVIDER_BEHAVIOR').length, 24);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => ['DIRECT_BEHAVIOR', 'STUBBED_PROVIDER_BEHAVIOR'].includes(x.behavior_test)).length, 29);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.e2e_validated).length, 0);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.upstream_integrated).length, 0);
  assert.equal(N02_CAPABILITY_EVIDENCE.filter(x => x.registration_and_agent_boundary_tested === true).length, 2);

  for (const item of N02_CAPABILITY_EVIDENCE) {
    assert.equal(item.handler_registered_expected, true, item.id);
    assert.equal(n02CapabilityRuntime.has(item.runtime_id), true, item.id + ' runtime handler');
    assert.ok(Array.isArray(item.test_evidence), item.id + ' test evidence');
    if (item.behavior_test === 'NO_DIRECT_CAPABILITY_TEST') assert.equal(item.test_evidence.length, 0, item.id);
    if (item.behavior_test === 'DIRECT_BEHAVIOR' || item.behavior_test === 'STUBBED_PROVIDER_BEHAVIOR') assert.ok(item.test_evidence.length > 0, item.id);
    if (item.registration_and_agent_boundary_tested) assert.ok(item.registration_test_evidence?.length > 0, item.id);
  }
});

test('N02 provider readiness distinguishes configured from connected and recognizes auth modes', () => {
  const hmac = getN02ProviderReadiness({
    NODE_ENV: 'production',
    SOUL_MESH_HMAC_SECRET: 'h'.repeat(32),
    GEMINI_API_KEY: 'test-key',
    OLLAMA_BASE_URL: 'http://127.0.0.1:11434',
  });
  assert.equal(hmac.authentication.mode, 'HMAC_CONFIGURED');
  assert.equal(hmac.authentication.configured, true);
  assert.equal(hmac.gemini.configured, true);
  assert.equal(hmac.gemini.connection, 'NOT_PROBED');
  assert.equal(hmac.ollama.configured, true);

  const shortHmac = getN02ProviderReadiness({
    NODE_ENV: 'production',
    SOUL_MESH_HMAC_SECRET: 'short',
    SOUL_MESH_TOKEN: 'fallback-token',
  });
  assert.equal(shortHmac.authentication.mode, 'HMAC_MISCONFIGURED');

  const token = getN02ProviderReadiness({ NODE_ENV: 'production', SOUL_MESH_TOKEN: 'token' });
  assert.equal(token.authentication.mode, 'TOKEN_CONFIGURED');

  const devOpen = getN02ProviderReadiness({ NODE_ENV: 'development' });
  assert.equal(devOpen.authentication.mode, 'DEV_OPEN');

  const missing = getN02ProviderReadiness({ NODE_ENV: 'production' });
  assert.equal(missing.authentication.mode, 'MISSING');
});

test('N02 readiness does not equate a Gemini wrapper with a validated capability', () => {
  const configured = getN02ProviderReadiness({
    NODE_ENV: 'production',
    SOUL_MESH_HMAC_SECRET: 'h'.repeat(32),
    GEMINI_API_KEY: 'test-key',
  });
  const localTested = evaluateN02CapabilityReadiness(getN02CapabilityEvidence('cot_arhd')!, true, configured);
  const geminiWrapper = evaluateN02CapabilityReadiness(getN02CapabilityEvidence('autonomous_embodiment')!, true, configured);
  const missingHandler = evaluateN02CapabilityReadiness(getN02CapabilityEvidence('cot_area')!, false, configured);

  assert.equal(localTested.status, 'AVAILABLE');
  assert.equal(localTested.behaviorTested, true);
  assert.equal(localTested.e2eValidated, false);
  assert.equal(geminiWrapper.status, 'DEGRADED');
  assert.equal(geminiWrapper.providerConfigured, true);
  assert.equal(geminiWrapper.providerConnection, 'NOT_PROBED');
  assert.equal(geminiWrapper.behaviorTested, true);
  assert.ok(geminiWrapper.reasons.includes('PROVIDER_CONNECTION_NOT_VERIFIED'));
  assert.equal(geminiWrapper.e2eValidated, false);
  assert.equal(missingHandler.status, 'UNAVAILABLE');
});

test('N02 catalog labels registered handlers separately from validated capabilities', () => {
  const catalog = getN02CapabilityCatalog();
  const wrapper = catalog.find(item => item.id === 'autonomous_embodiment');
  const local = catalog.find(item => item.id === 'cot_arhd');
  const localCore = catalog.find(item => item.id === 'cognitive.csae');
  assert.equal(wrapper?.execution, 'handler_registered');
  assert.equal(wrapper?.executionEvidence, 'HANDLER_REGISTERED');
  assert.equal(wrapper?.validation, 'BEHAVIOR_TESTED');
  assert.equal(wrapper?.readiness.e2eValidated, false);
  assert.equal(local?.execution, 'handler_registered');
  assert.equal(local?.validation, 'BEHAVIOR_TESTED');
  assert.equal(localCore?.validation, 'BEHAVIOR_TESTED');
});
