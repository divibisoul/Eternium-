# N02 capability evidence ledger — 2026-12-25

## Scope and counting

The historical UI catalog contains 29 capability records: 8 core routes and 21 external-source-triage records. The 21 are not absent from code: all 21 currently have handler functions in the N02 bridge and are registered in the canonical runtime. The accurate distinction is between **handler registration**, **behavior testing**, **provider readiness**, **upstream integration**, and **live E2E validation**.

| Evidence dimension | Current audited result |
|---|---:|
| Historical UI records | 29 |
| Core 8 | 8 |
| External 21 | 21 |
| Handler registrations mapped | 29 |
| Gemini-dependent handlers | 24 |
| Local handlers | 5 |
| Direct local behavior tests | 2 |
| Stubbed-provider behavior tests (19 Gemini wrappers) | 19 |
| Total behavior-tested handlers | 21 |
| Registration/agent-boundary tests (core routes) | 2 |
| Capability-specific live E2E validations | 0 |
| Named upstream integrations proven | 0 |

The 21 handler files are wrappers over the shared Gemini service (19) or local deterministic logic (2). The named upstream projects in `docs/N02-OSS-TRIAGE-ROUTING.json` are provenance/triage references; the 21 handler files do not call those upstream services directly. The two direct local behavior tests cover COT-ARHD and COT-AREA. The 19 Gemini-backed external wrappers now have deterministic stub-provider behavior tests; these exercise handler parsing and output assembly without contacting Gemini. NeuralForge and ASC have registration/agent-boundary tests, not direct handler behavior or live provider tests.

## Status semantics

- `handler_registered`: the capability has a dispatchable function in the N02 runtime.
- `provider_configured`: required environment configuration exists. This is not proof that the provider is reachable or that the key is valid.
- `provider_connection: NOT_PROBED`: no live health probe was performed.
- `behavior_tested`: a direct local test or a deterministic stub-provider test invokes the handler and asserts meaningful behavior. Registration-only tests do not qualify. Stub-provider behavior is not live provider validation.
- `e2e_validated`: a real process-level capability invocation completed against the required provider/service. Current count: zero.
- `upstream_integrated`: the handler calls the named upstream service directly. Triage mapping and Gemini wrappers do not qualify.
- `real_transaction_verified`: current count: zero for these 29 capabilities.

The runtime's `executableCapabilities` list remains the dispatch/handler-registration contract used by peer routing. It must not be interpreted as provider-connected or E2E-validated. The new evidence fields make those dimensions explicit without breaking dispatch.

## Provider and authentication

Gemini configuration is detected from the presence of `GEMINI_API_KEY`, `GOOGLE_API_KEY`, or `API_KEY`; the key value is never returned. A configured provider is still `NOT_PROBED`.

Mesh ingress authentication modes are reported without exposing secrets:
- `HMAC_CONFIGURED` (secret must be at least 32 UTF-8 bytes);
- `TOKEN_CONFIGURED`;
- `HMAC_MISCONFIGURED`;
- `DEV_OPEN` when no auth is configured outside production;
- `MISSING` when production has no valid HMAC or token.

Current authorization scope is global Mesh ingress. Capability-specific authorization is not established for these 29 historical capabilities.

## Conservative status

The public capability endpoint now reports `AVAILABLE` only when a handler is registered, required provider configuration exists, ingress auth is configured, and direct behavior testing exists. A handler that is merely registered is `DEGRADED`; no handler is `UNAVAILABLE`. E2E and upstream integration remain separate fields.

No capability record is deleted. The historical 8/21 classification remains in the manifest; the current state is recorded separately.
