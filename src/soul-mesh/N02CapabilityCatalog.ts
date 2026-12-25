import { SOUL_MESH_CAPABILITIES } from './SoulMeshCapabilities';
import { n02CapabilityRuntime } from './N02CapabilityRuntime';

/**
 * Runtime-aware catalog.
 *
 * A registered handler is not proof of provider configuration, successful
 * execution, unit behavior, live E2E, or validation. Keep those states
 * separate so a function in the registry cannot become a false-green.
 */
export function getN02CapabilityCatalog() {
  return SOUL_MESH_CAPABILITIES.map((capability) => {
    const handlerRegistered = n02CapabilityRuntime.has(capability.id);
    return {
      ...capability,
      owner: 'N02' as const,
      runtimeScope: 'N02CapabilityRuntime' as const,
      execution: handlerRegistered
        ? 'HANDLER_REGISTERED' as const
        : 'NOT_REGISTERED_IN_N02_CAPABILITY_RUNTIME' as const,
      handlerRegistered,
      providerConfiguration: 'NOT_VERIFIED' as const,
      testEvidence: 'NOT_LINKED' as const,
      liveE2EValidation: 'PENDING' as const,
      validated: false as const,
    };
  });
}

/**
 * True means a handler is registered in N02CapabilityRuntime only.
 * It does not prove provider configuration, successful execution, tests,
 * live provider E2E, or validation.
 */
export function canN02Handle(capability: string): boolean {
  return n02CapabilityRuntime.has(capability);
}
