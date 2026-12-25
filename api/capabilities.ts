import { SOUL_MESH_CAPABILITIES } from '../src/soul-mesh/SoulMeshCapabilities';
import { getN02RuntimeStatus } from '../src/soul-mesh/N02CapabilityRuntime';
import { evaluateN02CapabilityReadiness, getN02CapabilityEvidence } from '../src/soul-mesh/N02CapabilityReadiness';

const NODE_ID = 'N02' as const;
type CapabilityStatus = 'AVAILABLE' | 'DEGRADED' | 'UNAVAILABLE';

type CapabilityReadiness = {
  handlerRegistered: boolean;
  provider: string;
  providerConfigured: boolean | null;
  providerConnection: string;
  authMode: string;
  authConfigured: boolean;
  capabilitySpecificAuthorization: boolean;
  behaviorTest: string;
  behaviorTested: boolean;
  e2eValidated: boolean;
  realTransactionVerified: boolean;
  upstreamIntegrated: boolean;
  executionScope: string;
  limitations: string[];
  reasons: string[];
};

type CapabilityDocument = {
  node: typeof NODE_ID;
  providerReadiness: unknown;
  authentication: unknown;
  capabilities: Array<{
    id: string;
    version: string;
    implementation: string;
    status: CapabilityStatus;
    readiness: CapabilityReadiness;
    input: string[];
    output: string[];
    latency_ms: number | null;
    privacy: number | null;
    cost: number | null;
  }>;
};

function implementationFor(capabilityId: string): string {
  const evidence = getN02CapabilityEvidence(capabilityId);
  if (evidence?.provider === 'GEMINI') return 'gemini-shared-provider';
  if (evidence?.provider === 'LOCAL_COGNITIVE_PIPELINE') return 'local-cognitive-pipeline';
  if (evidence?.provider === 'LOCAL_DETERMINISTIC') return 'local-deterministic';
  if (capabilityId === 'ai.generate' || capabilityId === 'ai.multimodal' || capabilityId === 'cognitive-processing'
    || capabilityId.startsWith('gemini.') || capabilityId === 'inference.reason') return 'gemini-shared-provider';
  return 'internal-runtime-unmapped';
}

function unmappedReadiness(handlerRegistered: boolean, auth: any): CapabilityReadiness {
  return {
    handlerRegistered,
    provider: 'UNMAPPED',
    providerConfigured: null,
    providerConnection: 'NOT_PROBED',
    authMode: auth.mode,
    authConfigured: auth.configured,
    capabilitySpecificAuthorization: false,
    behaviorTest: 'NOT_MAPPED',
    behaviorTested: false,
    e2eValidated: false,
    realTransactionVerified: false,
    upstreamIntegrated: false,
    executionScope: 'NOT_CLASSIFIED',
    limitations: ['Capability is outside the 29-entry historical evidence matrix.'],
    reasons: ['NO_EVIDENCE_RECORD'],
  };
}

export default function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  const runtime = getN02RuntimeStatus();
  const executable = new Set(runtime.executableCapabilities);
  const body: CapabilityDocument = {
    node: NODE_ID,
    providerReadiness: runtime.providerReadiness,
    authentication: runtime.authentication,
    capabilities: SOUL_MESH_CAPABILITIES.map((capability) => {
      const handlerRegistered = executable.has(capability.id);
      const evidence = getN02CapabilityEvidence(capability.id);
      const readiness = evidence
        ? evaluateN02CapabilityReadiness(evidence, handlerRegistered, runtime.providerReadiness)
        : unmappedReadiness(handlerRegistered, runtime.authentication);
      const status = evidence
        ? readiness.status
        : handlerRegistered ? 'DEGRADED' : 'UNAVAILABLE';
      return {
        id: capability.id,
        version: capability.version,
        implementation: implementationFor(capability.id),
        status,
        readiness,
        input: ['text/plain'],
        output: ['text/plain'],
        latency_ms: null,
        privacy: null,
        cost: null,
      };
    }),
  };

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json(body);
}
