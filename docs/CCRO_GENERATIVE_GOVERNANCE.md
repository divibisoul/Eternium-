# N02 — CC–RO Generative Governance

**Owner:** N02 reasoning/specialized cognition and provider laboratory.  
**State:** proposed per-nucleus optimization contract; not a claim that every N02 capability is executable.

## Foundations
- Identity/provenance of prompts, model/provider, request, response, context, capability and source.
- Ownership of native reasoning/provider handlers.
- Separation of generated inference, evidence, decision, authorization and external action.
- Bounded resource/time/retry and continuity of correlation across Mesh and SARA.
- Provider independence: cloud APIs are optional; preserve local/provider adapters and fail clearly when unavailable.

## Principles
- N02 reasons and produces typed inference; N07 orchestrates; N06 owns cognitive support/planning and external capability authorization; N05 owns its inference/conversation/retrieval domain.
- A catalog entry is not an executor. Distinguish declared, registered, handler-bound, executable, tested and live-integrated.
- Preserve historical 29 capability IDs and 25-source fabric as separate inventories; reconcile rather than flatten.
- Keep model output untrusted until schema, provenance, policy and authorization gates pass.
- A fallback is a new provider attempt with explicit reason and same logical correlation/idempotency identity, not a fabricated success.

## Operational rules
1. Inspect main, all relevant N02 branches/PRs and actual handlers before changing catalog or runtime.
2. For every capability, bind ID/version → owner → handler → input/output schema → provider/model → auth → evidence.
3. Do not advertise capability as executable until direct behavior tests exercise the actual handler.
4. Preserve Gemini text/multimodal, specialist generation, Groq, Ollama/local and external adapters as distinct provider implementations; no provider is required for core SOUL availability.
5. Preserve source citations and model/provider provenance for every result used in RAG, decision or cross-nucleus composition.
6. Enforce HMAC, timestamp, nonce, replay protection, canonical JSON and response identity at ingress and egress; authentication does not imply authorization.
7. Reuse RGO/CCRO contracts and preserve Finding ≠ rule ≠ relation ≠ fruit.
8. On a limit, pause the affected inference/dispatch; investigate multiple possible missing sources/handlers/policies; implement preventive and generative mechanisms; test before resuming.
9. Audit fallback, rate limits, timeout, cancellation, retries, context truncation and partial provider outage.
10. Revisit source and capability declarations after observing results; preserve prior versions.

## Functional affinity
- N01: context/device registry and request routing.
- N03: semantic reasoning can analyze audio/transcripts; audio ownership remains N03.
- N04: reasoning results can feed document/tool/workflow execution; tool ownership remains N04.
- N05: compare inference/conversation interfaces and RGO finding shape; preserve distinct domain ownership.
- N06: hand off support/planning/agent work through authorized contracts; model output cannot activate an external capability.
- N07: consume canonical neural/resource admission and orchestration; N02 does not become the control plane.
- SARA/CCRO: emit evidence-bearing findings and accept CCRO gates without creating a second rule engine.

## Required input/output contract
Input: capability ID/version, caller/owner, correlation and idempotency IDs, context/source references, typed payload, authorization decision, resource/time budget, provider constraints.

Output: typed result or explicit failure, provider/model/version, evidence/source references, correlation, trace, token/resource metadata where measurable, retry/fallback history, execution state and epistemic status.

## Known work and unresolved gates
- Open N02 PR #65 aligns RGO adapter parity; PRs #63/#64 separate handler registration from execution evidence. Keep these changes distinct and review their ancestry before promotion.
- Earlier audit reported 29 legacy catalog IDs and 21 formerly catalog-only IDs receiving bridge functions; direct behavior tests for eight core routes and live provider E2E remained pending in the PR description. Reconcile against current HEAD before claiming closure.
- Canonical Go HMAC compatibility is represented by PR #61; exact-head cross-language tests remain necessary.
- External capability fabric, 25-source mapping, 13 pinned OSS adapters and Xun provenance require exact source pins and adapter-level execution evidence.
- RGO/CCRO gate must apply to direct intake as well as canonical loop; verify every direct route.
- The N02 workflow fan-out and live peer commissioning must be checked; historical CI is not current evidence.

## Optimization acceptance
A material N02 optimization must show: source inspection; owner/handler mapping; preventive and generative mechanisms; direct positive/negative/boundary tests; provider provenance; Mesh contract tests; exact commit CI; and real provider/peer execution before claiming integrated or online. No mock response, static catalog or successful HTTP status alone qualifies.


## Cross-cutting addendum — reciprocal reasoning perspectives and evidence-preserving descent

**State:** proposed N02-specific application; no provider or federation status is promoted by this document.  
**Source:** current SOUL/CC–RO direction received 2026-12-28; technical synthesis, not a verbatim history export.

- Preserve each reasoning perspective with its prompt/model/provider, context, scope, provenance and epistemic status. A narrower or earlier output may expose a useful distinction or boundary case.
- Compare perspectives in both directions (A→B and B→A); record the third result separately. Do not collapse outputs, infer truth from breadth, or treat agreement as independent evidence when the same source/model produced both.
- A capability label without a bound handler, schema, provider, permission, test and execution trace is a GAP/UNKNOWN, not an executable capability.
- When a limit or unknown appears, branch investigation across prompt, context, provider, model, handler, schema, source and authorization. Follow newly discovered dependencies back to affected prior contracts without rewriting their historical state.
- Preserve the boundary: N02 owns specialized reasoning; N07 remains the control plane and execution boundary; N05 owns retrieval; N06 owns cognitive planning/authorization; SARA owns its governance and continuity functions.
- A typed model output is not an authorization or external action. Keep confidence, evidence, decision, authorization, execution and observed fruit distinct.

**Acceptance:** reciprocal comparison traces, third artifact with provenance, gap branches, provider/handler tests, canonical RGO contract parity, HMAC interoperability and real peer evidence before integrated status.


## Ontological framing and engineering boundary

The shared CC–RO framework preserves three dual nuclei and six identities: Brahmā–Sarasvatī, Viṣṇu–Lakṣmī and Śiva–Śakti. The triune relation is recorded as a conceptual/ontological model in which a relation can yield a third result that becomes input to another cycle. The Supreme Divinity as Provedor of mechanisms is a theological premise within that framework.

This framing does not make the local software component identical to a deity, does not transfer runtime ownership between repositories, and is not engineering evidence. Code-level manifestation still requires an explicit contract, implementation, test, trace and observed result. The local owner and its execution boundary remain unchanged.


## Operational mapping of CC, RO and the relational field

**State:** PROPOSED_DOMAIN_MAPPING for N02; it does not make the software component identical to a metaphysical nucleus.

CC examines task, prompt, context and provider outputs; RO accepts and manifests only supported, validated results; the relational field connects user, agent, provider, evidence and control plane.

Keep the three operations distinct and mutually related. The relational field is not a new microservice or a substitute for local ownership. The supplied framework names a measure of relation but does not define a unit, calibration or measurement protocol; retain that as NOT_DEFINED and do not invent a metric. Symbolic/ontological framing can guide architecture, while only code, tests and proportional runtime traces establish local engineering behavior.
