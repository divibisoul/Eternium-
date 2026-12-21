import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { canonicalLegacyMeshEnvelope, canonicalModernMeshRequest } from './GoCanonicalJson.ts';

const secret = '01234567890123456789012345678901';

test('N02 modern Mesh request matches the N07 Go canonicalWire golden vector', () => {
  const message = {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'modern-vector-1',
    correlationId: 'modern-correlation',
    source: 'N02',
    target: 'N07',
    kind: 'request',
    capability: 'mesh.ping',
    payload: {
      z: '<tag>&',
      a: { '10': 'ten', '2': 'two', line: '\u2028' },
      floatLarge: 1e6,
      floatSmall: 1e-6,
      floatNegative: -1e-5,
    },
    timestamp: 1790000000000,
    meta: { runtime: 'n02', transport: 'HTTP', encoding: 'json', version: '1.1.0' },
  };
  const canonical = canonicalModernMeshRequest(message, 'modern-vector-nonce');
  const signature = createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
  assert.equal(signature, '6be1256f5f0e7bab6376b70afd03a8d21b31ad4f7fe437b5e7cce6fa1c798ed4');
});

test('N02 legacy envelope matches the N07 Go MeshEnvelope golden vector', () => {
  const envelope = {
    version: '1.0',
    contractVersion: '1.1.0',
    messageId: 'vector-1',
    source: 'N01',
    target: 'N07',
    timestamp: 1790000000000,
    nonce: 'vector-nonce',
    correlationId: 'vector-correlation',
    type: 'TASK',
    ttl: 7,
    payload: {
      z: '<tag>&',
      a: { '10': 'ten', '2': 'two', line: '\u2028' },
      floatLarge: 1e6,
      floatSmall: 1e-6,
      floatNegative: -1e-5,
    },
    operation: 'mesh.execute@1.0.0',
    metadata: { traceparent: '00-vector' },
  };
  const canonical = canonicalLegacyMeshEnvelope(envelope);
  const signature = createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
  assert.equal(signature, '50cfe370a6f19d03bcd70d06d85b7d6a1efeb9dac692f07075c851e80237fb41');
});
