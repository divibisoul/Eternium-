import test from 'node:test';
import assert from 'node:assert/strict';
import { createN02AIProviderBridge } from './N02AIProviderBridge';
import { setN02ExternalProviderOverrideForTests } from './handlers/N02ExternalHandlerSupport';

const fakeProviderJson = JSON.stringify({
  representation: 'stub-representation', confidence: 0.75,
  goal: 'stub-goal', actions: ['bounded-action'], stop_conditions: ['stop'],
  designs: [{ id: 'candidate-1' }], assumptions: ['assumption'],
  entities: [{ id: 'entity-1' }], physics: [{ law: 'bounded' }], invariants: ['invariant'],
  strategic_goal: 'stub-strategy', hierarchy: [{ id: 'h1' }], resource_allocation: { cpu: 1 }, review_points: ['review'],
  diagnosis: 'stub-diagnosis', recommended_changes: ['change'],
  risk: ['bounded-risk'], patch: 'proposed-patch', tests: ['test'], reasoning: 'stub-reasoning',
  components: [{ id: 'component-1' }], interfaces: [{ id: 'interface-1' }],
  shared_principles: ['principle'], cross_domain_mappings: [{ from: 'a', to: 'b' }], contradictions: [], open_questions: [],
  hypotheses: [{ id: 'hypothesis-1' }], evaluation_protocol: [{ step: 'evaluate' }], selection_rules: ['select'],
  subtasks: ['stub-subtask'], preconditions: [], procedure: [{ step: 'do' }], verification: ['verify'], failure_modes: [],
  canonical_capability: 'stub-capability', mapping: { field: 'value' }, validation: ['valid'],
  decision: 'allow_with_constraints', reasons: ['reason'], required_controls: ['control'],
  threats: [{ id: 'threat-1' }], priority_controls: ['control'], unknowns: [],
  risk_level: 'low', violations: [], required_safeguards: ['safeguard'],
  derivation: ['derive'], equations: ['e=mc2'], checks: ['check'], conclusion: 'stub-conclusion', uncertainties: [],
  model: 'bounded-probabilistic-model', observables: ['observable'], limitations: ['no-hardware'],
});

const cases: Array<[string, Record<string, unknown>, string]> = [
  ['multimodal_cortex', { text: 'analyze this bounded text' }, 'fused_representation'],
  ['autonomous_embodiment', { state: { environment: 'test' }, constraints: [] }, 'decision'],
  ['biomolecular_designer', { target: 'test-target', design_budget: 2 }, 'designs'],
  ['reality_synthesis', { scene: 'bounded test scene', simulation_steps: 2 }, 'world_model'],
  ['strategic_planning', { objective: 'test objective', resources: { time: 1 }, constraints: [], horizon: 2 }, 'strategic_goal'],
  ['adaptation_module', { pre_spikes: [0, 1], post_spikes: [1, 2], weights: [0.2, 0.3], feedback: 'bounded feedback' }, 'updated_weights'],
  ['scre', { target_code: 'const value = 1;', objective: 'review only', language: 'typescript' }, 'patch'],
  ['ecas', { experts: [{ id: 'expert-1', description: 'bounded input' }], scale: 1 }, 'synthesis'],
  ['eus', { domains: ['neuroscience', 'music'], question: 'compare bounded concepts' }, 'shared_principles'],
  ['mlfg', { tasks: [{ id: 'task-1', description: 'bounded task' }], meta_budget: 1 }, 'hypotheses'],
  ['emergent_cognition', { objective: 'decompose bounded objective', subtasks: [] }, 'spawned_children'],
  ['skill_acquisition', { skill_name: 'test-skill', demonstrations: [{ input: 'a', output: 'b' }] }, 'skill'],
  ['uci', { protocol: 'test-protocol', operation: 'map', fields: ['a'] }, 'canonical_capability'],
  ['ethical_governance', { decision: 'test decision', context: { scope: 'test' } }, 'critic'],
  ['strategic_defense', { signals: [{ kind: 'test-signal' }], controls: ['monitor'] }, 'threats'],
  ['existential_safety', { action: 'bounded test action', constitution: ['human oversight'] }, 'risk_level'],
  ['einstein_reasoning', { problem: 'bounded reasoning problem', data: [] }, 'conclusion'],
  ['einstein_quantum', { probabilities: [0.5, 0.5], scale: 1 }, 'shannon_entropy_bits'],
  ['cot_drc', { problem: 'bounded decomposition problem', subtasks: [] }, 'subtask_count'],
];

test('19 Gemini-backed N02 wrappers execute their handler logic with an explicit stub provider', async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const providerCalls: string[] = [];
  const restore = setN02ExternalProviderOverrideForTests({
    text: async (prompt, correlationId) => {
      providerCalls.push(correlationId + ':' + prompt.slice(0, 32));
      return fakeProviderJson;
    },
  });

  try {
    const bridge = createN02AIProviderBridge();
    for (const [capability, payload, expectedField] of cases) {
      const correlationId = 'stub-' + capability;
      const handler = bridge[capability];
      assert.equal(typeof handler, 'function', capability + ' handler registered');
      const result = await handler({
        source: 'N07',
        target: 'N02',
        capability,
        correlationId,
        payload,
      } as any);
      assert.ok(result && typeof result === 'object', capability + ' result');
      assert.ok(expectedField in (result as Record<string, unknown>), capability + ' output field ' + expectedField);
    }
    assert.ok(providerCalls.length >= cases.length, 'provider stub was called by the wrappers');
  } finally {
    restore();
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
