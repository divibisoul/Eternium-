import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { canonicalLegacyMeshEnvelope, canonicalLegacyMeshResponse, canonicalModernMeshRequest } from './GoCanonicalJson.ts';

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

test('N02 legacy response canonicalization matches the N07 Go golden vector', () => {
  const response = {
    contractVersion: '1.1.0',
    id: 'legacy-vector-response',
    source: 'N07',
    target: 'N02',
    timestamp: 1790000000000,
    correlationId: 'modern-correlation',
    kind: 'response',
    capability: 'mesh.ping',
    payload: {
      z: '<tag>&',
      a: { '10': 'ten', '2': 'two', line: '\u2028' },
      floatLarge: 1e6,
      floatSmall: 1e-6,
      floatNegative: -1e-5,
    },
  };
  const canonical = canonicalLegacyMeshResponse(response, 'legacy-vector-nonce');
  const signature = createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
  assert.equal(signature, 'c4c6be1b01f70925c94398eaf57fbe895cef476b9676a4134fa85f3ef1590d23');
});


test('N02 active peer client signs Go-compatible requests and verifies modern responses from N01-N06 peers', async () => {
  const { createServer } = await import('node:http');
  const previousUrl = process.env.SOUL_MESH_N03_URL;
  const previousSecret = process.env.SOUL_MESH_HMAC_SECRET;
  const previousNodeEnv = process.env.NODE_ENV;
  const serverSecret = secret;
  let serverFailure: Error | undefined;
  const server = createServer(async (request, response) => {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const incoming = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const nonce = String(request.headers['x-soul-mesh-nonce'] ?? '');
      const supplied = String(request.headers['x-soul-mesh-hmac'] ?? '');
      const expected = createHmac('sha256', serverSecret)
        .update(canonicalModernMeshRequest(incoming, nonce), 'utf8')
        .digest('hex');
      assert.equal(nonce, incoming.nonce);
      assert.equal(supplied, expected, 'N02 peer request must match the N07 Go canonical request bytes');

      const unsignedResponse = {
        protocol: 'soul-mesh/1',
        contractVersion: '1.1.0',
        id: 'n03-response-vector',
        correlationId: incoming.correlationId,
        source: 'N03',
        target: 'N02',
        kind: 'response',
        capability: incoming.capability,
        payload: { ok: true, handler: 'N03.mesh.ping' },
        timestamp: Date.now(),
        nonce: 'n03-response-vector-nonce',
      };
      const hmac = createHmac('sha256', serverSecret)
        .update(canonicalModernMeshRequest(unsignedResponse, unsignedResponse.nonce), 'utf8')
        .digest('hex');
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ ...unsignedResponse, hmac }));
    } catch (error) {
      serverFailure = error instanceof Error ? error : new Error(String(error));
      response.writeHead(500, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: serverFailure.message }));
    }
  });

  try {
    process.env.SOUL_MESH_HMAC_SECRET = serverSecret;
    process.env.NODE_ENV = 'test';
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    process.env.SOUL_MESH_N03_URL = `http://127.0.0.1:${address.port}/api/soul-mesh`;

    const { requestPeerCapability } = await import('../../api/soul-mesh/peer-client.ts');
    const result = await requestPeerCapability('N03', 'mesh.ping', { probe: 'N02_PEER_CLIENT_GO_HMAC' }, 5000, 0);
    if (serverFailure) throw serverFailure;
    assert.equal(result.source, 'N03');
    assert.equal(result.target, 'N02');
    assert.equal((result.payload as { ok?: boolean }).ok, true);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    if (previousUrl === undefined) delete process.env.SOUL_MESH_N03_URL;
    else process.env.SOUL_MESH_N03_URL = previousUrl;
    if (previousSecret === undefined) delete process.env.SOUL_MESH_HMAC_SECRET;
    else process.env.SOUL_MESH_HMAC_SECRET = previousSecret;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
