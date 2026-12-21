import type { SoulMeshMessage } from './SoulMeshProtocol';

export const SOUL_SPECIALIST_AGENT_IDS = Object.freeze([
  'SOUL.research',
  'SOUL.neuro',
  'SOUL.biochem',
  'SOUL.ethnobotany',
  'SOUL.cognition',
  'SOUL.software',
  'SOUL.synergy',
  'SOUL.memory',
  'SOUL.auditor',
  'SOUL.evolution',
] as const);

export type SoulSpecialistAgentId = typeof SOUL_SPECIALIST_AGENT_IDS[number];

export type SpecialistGenerationRequest = {
  specialistAgentId: SoulSpecialistAgentId;
  text: string;
  additionalSystemInstruction: string;
};

/**
 * N02 accepts specialist prompt appendices only from the authenticated N07
 * federation caller. The appendix extends, but never replaces, N02's safety
 * preamble and native system instruction. This capability has no native tools.
 */
export function resolveSpecialistGenerationRequest(message: SoulMeshMessage): SpecialistGenerationRequest {
  if (message.source !== 'N07') throw new Error('SPECIALIST_GENERATION_CALLER_NOT_AUTHORIZED');

  const payload = message.payload && typeof message.payload === 'object'
    ? message.payload as Record<string, unknown>
    : {};

  const specialistAgentId = typeof payload.specialistAgentId === 'string'
    ? payload.specialistAgentId.trim()
    : '';
  if (!SOUL_SPECIALIST_AGENT_IDS.includes(specialistAgentId as SoulSpecialistAgentId)) {
    throw new Error('SPECIALIST_GENERATION_AGENT_NOT_ALLOWLISTED');
  }

  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!text || text.length > 16000) throw new Error('SPECIALIST_GENERATION_TEXT_OUT_OF_RANGE');

  const additionalSystemInstruction = typeof payload.additionalSystemInstruction === 'string'
    ? payload.additionalSystemInstruction.trim()
    : '';
  if (!additionalSystemInstruction || additionalSystemInstruction.length > 40000) {
    throw new Error('SPECIALIST_GENERATION_INSTRUCTION_OUT_OF_RANGE');
  }

  if (payload.useWebSearch === true || payload.enableCodeExecution === true
    || payload.tools !== undefined || payload.nativeTools !== undefined) {
    throw new Error('SPECIALIST_GENERATION_TOOLS_MUST_REMAIN_DISABLED');
  }

  return {
    specialistAgentId: specialistAgentId as SoulSpecialistAgentId,
    text,
    additionalSystemInstruction,
  };
}
