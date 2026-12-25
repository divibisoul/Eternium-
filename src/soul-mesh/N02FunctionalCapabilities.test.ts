import test from 'node:test';
import assert from 'node:assert/strict';
import { getN02CapabilityCatalog, canN02Handle } from './N02CapabilityCatalog.ts';
import { n02CapabilityRuntime, n02AgentRegistry } from './N02CapabilityRuntime.ts';

test('NeuralForge and ASC are declared and executable through the canonical runtime', () => {
  assert.equal(canN02Handle('neural_forge'), true);
  assert.equal(canN02Handle('asc'), true);
  assert.equal(n02CapabilityRuntime.has('neural_forge'), true);
  assert.equal(n02CapabilityRuntime.has('asc'), true);
});

test('N02 capability catalog separates handler registration from validation', () => {
  const catalog = getN02CapabilityCatalog();
  const neuralForge = catalog.find(c => c.id === 'neural_forge');
  const asc = catalog.find(c => c.id === 'asc');
  for (const entry of [neuralForge, asc]) {
    assert.equal(entry?.execution, 'HANDLER_REGISTERED');
    assert.equal(entry?.handlerRegistered, true);
    assert.equal(entry?.runtimeScope, 'N02CapabilityRuntime');
    assert.equal(entry?.providerConfiguration, 'NOT_VERIFIED');
    assert.equal(entry?.testEvidence, 'NOT_LINKED');
    assert.equal(entry?.liveE2EValidation, 'PENDING');
    assert.equal(entry?.validated, false);
  }
});

test('N02 catalog never promotes handler registration to validated execution', () => {
  const catalog = getN02CapabilityCatalog();
  assert.ok(catalog.length > 0);
  for (const entry of catalog) {
    assert.notEqual(entry.execution, 'executable');
    assert.equal(entry.validated, false);
    assert.equal(entry.liveE2EValidation, 'PENDING');
    assert.equal(entry.handlerRegistered, n02CapabilityRuntime.has(entry.id));
  }
});

test('NeuralForge and ASC use dedicated agent boundaries', () => {
  const agents = n02AgentRegistry.list();
  assert.deepEqual(
    agents.find(a => a.id === 'N02.neural-modeling-agent')?.capabilities,
    ['neural_forge'],
  );
  assert.deepEqual(
    agents.find(a => a.id === 'N02.scientific-discovery-agent')?.capabilities,
    ['asc'],
  );
});

import { N02_EXTERNAL_AGENT_BY_CAPABILITY } from './N02CapabilityRuntime.ts';

test('Every external N02 capability has a dedicated functional agent boundary', () => {
  for (const [capability, agentId] of Object.entries(N02_EXTERNAL_AGENT_BY_CAPABILITY)) {
    const agent = n02AgentRegistry.list().find(item => item.id === agentId);
    assert.ok(agent, 'missing agent for ' + capability);
    assert.ok(agent?.capabilities.includes(capability), 'capability not bound to ' + agentId + ': ' + capability);
    assert.notEqual(agentId, 'N02.inference-agent');
  }
});
