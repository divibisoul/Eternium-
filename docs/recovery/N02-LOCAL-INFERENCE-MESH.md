# N02 local-only inference over its existing agent boundary

This candidate extends the existing `ai.generate.ollama` handler without creating
another provider owner or another agent. It is not a claim that all 25 registered
agent wrappers are running models. The native registry returns the existing
`N02.inference-agent` identity in the result. Existing legacy mode stays intact.

- Foundation: N02 is the native inference/agent owner. Mesh transports
  authenticated requests and signed responses. An Ollama-compatible endpoint
  means protocol compatibility, not proof that the Ollama binary is running.
- Principle: a participating agent receives a request, executes a bounded model
  operation and returns the actual result with explicit identity, correlation
  and measured tokens; no paid provider fallback.
- Law: strict local mode registers only with an exact loopback URL, fixed
  operator model identity, locally generated endpoint token and 32-byte Mesh
  HMAC configuration. No proxies, redirects, secondary orbital/provider
  preflight, arbitrary model overrides or tools. Input text at most 2048 UTF-8
  bytes; 64 generated tokens; bounded 16 KiB response, one concurrent request,
  20-second timeout; receipt token totals must match actual server response.
- Rule: `N02_OLLAMA_LOCAL_ONLY=true`, `OLLAMA_BASE_URL=http://127.0.0.1:19890`,
  `OLLAMA_MODEL=local-qwen`, `N02_LOCAL_MODEL_TOKEN` local synthetic secret,
  and existing signed Mesh settings. The only request field is `text`.
  Configure operator-owned loopback model with its local token. No external key.
- Fruit: response includes existing N02 agent ID, actual text and reported usage,
  caller correlation, bounded scope and no external tools. A distinct native
  agent route `mesh.peer.ping` already calls N01 using the authenticated
  N02 peer client; its parent correlation remains intact.
- Autoimmunity and evolution: fail closed on wrong endpoint/model, malformed
  inputs, invalid token receipt and missing authentication. Future routes must
  preserve provider and agent authority, and be tested independently. The local
  model's output is not an attestation of truth; an independently verified
  consumer is needed for any consequential transformation.
- Reversal: disable this strict mode or remove local endpoint configuration;
  no durable store, schema or ownership change. Do not use legacy network
  routes under a zero-cost constraint.

Local evidence uses SHA256-verified Qwen2.5 0.5B GGUF (Apache-2.0) with llama.cpp
CPU, not a paid API or an Ollama executable. Model weights are not in Git.
On the N02 candidate base, 25 agent IDs, 45 declared capabilities, 39 handlers
registered without configuration, 40 including the strict local route. This
counts handler registration, not each model being active or all routes verified.
Actual signed N06 and N03 text requests produced correct arithmetic text at
this local configuration. An actual N02 agent callback to N01 returned a
separate authenticated ping result and preserved parent correlation. Oversized
input, model override and unsigned request were rejected. Full system,
production and all agent activation remain unverified.
