import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSpecialistGenerationRequest } from './N02SpecialistInstruction.ts';
import type { SoulMeshMessage } from './SoulMeshProtocol.ts';

function message(source: SoulMeshMessage['source'], payload: Record<string, unknown>): SoulMeshMessage {
  return {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'message-1',
    correlationId: 'correlation-1',
    source,
    target: 'N02',
    kind: 'request',
    capability: 'inference.specialist.generate',
    payload,
    timestamp: Date.now(),
  };
}

const validPayload = {
  specialistAgentId: 'SOUL.research',
  text: 'Compare the evidence for the stated hypothesis.',
  additionalSystemInstruction: 'You are the SOUL research specialist. Follow the evidence contract.',
};

test('specialist generation accepts an allowlisted N07 request', () => {
  const request = resolveSpecialistGenerationRequest(message('N07', validPayload));
  assert.equal(request.specialistAgentId, 'SOUL.research');
  assert.equal(request.text, validPayload.text);
  assert.equal(request.additionalSystemInstruction, validPayload.additionalSystemInstruction);
});

test('specialist generation rejects callers other than N07', () => {
  assert.throws(
    () => resolveSpecialistGenerationRequest(message('N01', validPayload)),
    /SPECIALIST_GENERATION_CALLER_NOT_AUTHORIZED/,
  );
});

test('specialist generation rejects unknown agent identities', () => {
  assert.throws(
    () => resolveSpecialistGenerationRequest(message('N07', { ...validPayload, specialistAgentId: 'SOUL.root' })),
    /SPECIALIST_GENERATION_AGENT_NOT_ALLOWLISTED/,
  );
});

test('specialist generation rejects empty or oversized inputs', () => {
  assert.throws(
    () => resolveSpecialistGenerationRequest(message('N07', { ...validPayload, text: ' ' })),
    /SPECIALIST_GENERATION_TEXT_OUT_OF_RANGE/,
  );
  assert.throws(
    () => resolveSpecialistGenerationRequest(message('N07', { ...validPayload, additionalSystemInstruction: 'x'.repeat(40001) })),
    /SPECIALIST_GENERATION_INSTRUCTION_OUT_OF_RANGE/,
  );
});

test('specialist generation rejects any native tool activation', () => {
  assert.throws(
    () => resolveSpecialistGenerationRequest(message('N07', { ...validPayload, enableCodeExecution: true })),
    /SPECIALIST_GENERATION_TOOLS_MUST_REMAIN_DISABLED/,
  );
  assert.throws(
    () => resolveSpecialistGenerationRequest(message('N07', { ...validPayload, tools: [] })),
    /SPECIALIST_GENERATION_TOOLS_MUST_REMAIN_DISABLED/,
  );
});
