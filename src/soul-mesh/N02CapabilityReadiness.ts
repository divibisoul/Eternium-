import evidenceDocument from '../../data/n02-capability-evidence.json';

export type N02AuthMode =
  | 'HMAC_CONFIGURED'
  | 'HMAC_MISCONFIGURED'
  | 'TOKEN_CONFIGURED'
  | 'DEV_OPEN'
  | 'MISSING';

export type N02ReadinessStatus = 'AVAILABLE' | 'DEGRADED' | 'UNAVAILABLE';

export interface N02ProviderReadiness {
  gemini: { configured: boolean; connection: 'NOT_PROBED' | 'CONNECTED' | 'DISCONNECTED' };
  ollama: { configured: boolean; connection: 'NOT_PROBED' | 'CONNECTED' | 'DISCONNECTED' };
  authentication: {
    mode: N02AuthMode;
    configured: boolean;
    production: boolean;
    scope: 'GLOBAL_MESH_INGRESS';
    capabilityScoped: false;
  };
}

export const N02_CAPABILITY_EVIDENCE = evidenceDocument.capabilities;
export type N02CapabilityEvidence = (typeof N02_CAPABILITY_EVIDENCE)[number];

const evidenceById = new Map<string, N02CapabilityEvidence>();

for (const item of N02_CAPABILITY_EVIDENCE) {
  evidenceById.set(item.id, item);
  evidenceById.set(item.runtime_id, item);
}

export function getN02CapabilityEvidence(id: string): N02CapabilityEvidence | undefined {
  return evidenceById.get(id);
}

export function getN02ProviderReadiness(
  env: Record<string, string | undefined> = ((globalThis as any).process?.env ?? {}),
): N02ProviderReadiness {
  const geminiConfigured = Boolean(
    env.GEMINI_API_KEY?.trim() || env.GOOGLE_API_KEY?.trim() || env.API_KEY?.trim(),
  );
  const ollamaConfigured = Boolean(env.OLLAMA_BASE_URL?.trim());
  const hmacSecret = env.SOUL_MESH_HMAC_SECRET?.trim() ?? '';
  const tokenConfigured = Boolean(env.SOUL_MESH_TOKEN?.trim());
  const hmacPresent = Boolean(hmacSecret);
  const hmacValid = hmacPresent && new TextEncoder().encode(hmacSecret).length >= 32;
  const production = env.NODE_ENV === 'production';

  let mode: N02AuthMode;
  if (hmacPresent) mode = hmacValid ? 'HMAC_CONFIGURED' : 'HMAC_MISCONFIGURED';
  else if (tokenConfigured) mode = 'TOKEN_CONFIGURED';
  else mode = production ? 'MISSING' : 'DEV_OPEN';

  return {
    gemini: { configured: geminiConfigured, connection: 'NOT_PROBED' },
    ollama: { configured: ollamaConfigured, connection: 'NOT_PROBED' },
    authentication: {
      mode,
      configured: mode === 'HMAC_CONFIGURED' || mode === 'TOKEN_CONFIGURED',
      production,
      scope: 'GLOBAL_MESH_INGRESS',
      capabilityScoped: false,
    },
  };
}

export function evaluateN02CapabilityReadiness(
  evidence: N02CapabilityEvidence,
  handlerRegistered: boolean,
  providers: N02ProviderReadiness = getN02ProviderReadiness(),
) {
  const providerConfigured = evidence.provider === 'GEMINI'
    ? providers.gemini.configured
    : true;
  const authConfigured = providers.authentication.configured;
  const behaviorTested = evidence.behavior_test === 'DIRECT_BEHAVIOR'
    || evidence.behavior_test === 'STUBBED_PROVIDER_BEHAVIOR';
  const providerConnectionReady = evidence.provider !== 'GEMINI'
    || providers.gemini.connection === 'CONNECTED';
  const status: N02ReadinessStatus = !handlerRegistered
    ? 'UNAVAILABLE'
    : providerConfigured && providerConnectionReady && authConfigured && behaviorTested
      ? 'AVAILABLE'
      : 'DEGRADED';

  const reasons: string[] = [];
  if (!handlerRegistered) reasons.push('HANDLER_NOT_REGISTERED');
  if (!providerConfigured) reasons.push('PROVIDER_NOT_CONFIGURED');
  if (!authConfigured) reasons.push('MESH_AUTH_NOT_CONFIGURED');
  if (!behaviorTested) reasons.push('NO_BEHAVIOR_TEST');
  if (!providerConnectionReady) reasons.push('PROVIDER_CONNECTION_NOT_VERIFIED');
  if (!evidence.e2e_validated) reasons.push('CAPABILITY_E2E_NOT_VALIDATED');
  if (!evidence.upstream_integrated && evidence.historical_bucket === 'EXTERNAL_21') {
    reasons.push('NAMED_UPSTREAM_NOT_INTEGRATED');
  }

  return {
    status,
    handlerRegistered,
    provider: evidence.provider,
    providerConfigured,
    providerConnection: evidence.provider === 'GEMINI' ? providers.gemini.connection : 'LOCAL' as const,
    authMode: providers.authentication.mode,
    authConfigured,
    capabilitySpecificAuthorization: evidence.capability_specific_authorization,
    behaviorTest: evidence.behavior_test,
    behaviorTested,
    e2eValidated: evidence.e2e_validated,
    realTransactionVerified: evidence.real_transaction_verified,
    upstreamIntegrated: evidence.upstream_integrated,
    executionScope: evidence.execution_scope,
    limitations: evidence.limitations,
    reasons,
  };
}
