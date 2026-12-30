import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWithOllama, ollamaConfigured } from './N02OllamaProviderBridge.ts';

test('strict local mode refuses external endpoints, missing token and model override', async () => {
 const old = {...process.env};
 try {
   process.env.N02_OLLAMA_LOCAL_ONLY='true';
   process.env.OLLAMA_BASE_URL='https://example.invalid';
   process.env.OLLAMA_MODEL='local-qwen';
   process.env.N02_LOCAL_MODEL_TOKEN='fixture-not-paid-token';
   process.env.SOUL_MESH_HMAC_SECRET='0123456789abcdef0123456789abcdef';
   assert.equal(ollamaConfigured(),false);
   await assert.rejects(generateWithOllama({text:'hi'}), /LOCAL_OLLAMA_CONFIG_INVALID/);
   process.env.OLLAMA_BASE_URL='http://127.0.0.1:19890';
   delete process.env.N02_LOCAL_MODEL_TOKEN;
   assert.equal(ollamaConfigured(),false);
   process.env.N02_LOCAL_MODEL_TOKEN='fixture-not-paid-token';
   assert.equal(ollamaConfigured(),true);
   await assert.rejects(generateWithOllama({text:'hi',model:'remote-model'}), /LOCAL_OLLAMA_INPUT_INVALID/);
   await assert.rejects(generateWithOllama({text:'x'.repeat(2049)}), /LOCAL_OLLAMA_INPUT_INVALID/);
   await assert.rejects(generateWithOllama({text:'hi',system:'override'}), /LOCAL_OLLAMA_INPUT_INVALID/);
 } finally {
   for (const k of ['N02_OLLAMA_LOCAL_ONLY','OLLAMA_BASE_URL','OLLAMA_MODEL','N02_LOCAL_MODEL_TOKEN','SOUL_MESH_HMAC_SECRET']) {
     if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];
   }
 }
});
