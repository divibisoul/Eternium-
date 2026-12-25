import { SOUL_MESH_CAPABILITIES } from './SoulMeshCapabilities';
import { n02CapabilityRuntime } from './N02CapabilityRuntime';
import { evaluateN02CapabilityReadiness, getN02CapabilityEvidence, getN02ProviderReadiness } from './N02CapabilityReadiness';

/**
 * Runtime-aware catalog. "handler_registered" means dispatchable through N02;
 * it does not assert provider connectivity, behavior validation, or E2E success.
 */
export function getN02CapabilityCatalog() {
  const providers = getN02ProviderReadiness();
  return SOUL_MESH_CAPABILITIES.map((capability) => {
    const handlerRegistered = n02CapabilityRuntime.has(capability.id);
    const evidence = getN02CapabilityEvidence(capability.id);
    const readiness = evidence
      ? evaluateN02CapabilityReadiness(evidence, handlerRegistered, providers)
      : {
          status: handlerRegistered ? 'DEGRADED' as const : 'UNAVAILABLE' as const,
          handlerRegistered,
          provider: 'UNMAPPED',
          providerConfigured: null,
          providerConnection: 'NOT_PROBED',
          authMode: providers.authentication.mode,
          authConfigured: providers.authentication.configured,
          behaviorTest: 'NOT_MAPPED',
          behaviorTested: false,
          e2eValidated: false,
          realTransactionVerified: false,
          upstreamIntegrated: false,
          executionScope: 'NOT_CLASSIFIED',
          limitations: ['Capability is outside the 29-entry historical evidence matrix.'],
          reasons: ['NO_EVIDENCE_RECORD'],
        };
    return {
      ...capability,
      owner: 'N02' as const,
      execution: handlerRegistered ? 'handler_registered' as const : 'declared_only' as const,
      executionEvidence: handlerRegistered ? 'HANDLER_REGISTERED' as const : 'NO_HANDLER' as const,
      validation: readiness.behaviorTested ? 'BEHAVIOR_TESTED' as const : 'UNVERIFIED' as const,
      readiness,
    };
  });
}

export function canN02Handle(capability: string): boolean {
  return n02CapabilityRuntime.has(capability);
}
