# Agent OS production foundation — proposed

Agent OS is the governed agent execution environment, not the Company OS or a second Runtime. It consumes canonical execution authorization and reports normalized evidence. Start with a deterministic adapter; integrate Hermes and local inference after contract tests.

## Minimal module map
- contracts: execution-grant, adapter request/result, session checkpoint, evidence envelope (versioned, canonical IDs reused).
- supervisor: lifecycle, bounded process launch, cancellation, timeouts, checkpoint/recovery; no privileged shell or unrestricted tool access.
- adapters: deterministic test worker, approved local harness, Runtime client, Compute client; external harnesses disabled for protected data.
- context: scoped read-only context assembly, redaction, explicit artifact permissions.
- assurance: local evaluation and sanitized trace export; proposals only, no autonomous production changes.

## Lifecycle
accepted grant -> admitted -> running -> checkpointed -> terminal evidence; failure/cancel/unknown require cleanup or reconciliation. Reject invalid audience, expiry, digest, tenant, revoked or reused grants. A checkpoint cannot create a new canonical run or override permission. Compute leases are fenced and local guard may veto. No direct DB access, self-approval, provider fallback, or autonomous deploy.

## First increment
Define fixture-based contract tests: invalid grant/denied action never invokes harness; expired lease cannot report completion; timeout cancels; restart restores checkpoint without repeating side effects; unknown result becomes reconciliation_required; trace redaction; local offline deterministic task. Then integrate actual Core/Runtime contracts under review. No invented production endpoint or token format is authorized.

## Cross-repository invariants
- Proposed architecture; requires ratification in aion-docs before implementation or activation. Existing ADR-002, ADR-003, ADR-016 and platform contract lock remain binding.
- Core decides; Runtime is the sole governed command ingress; Data persists canonical truth. Satellites are authenticated clients/adapters, never alternative authorization authorities.
- Use existing tenant, actor, run, execution and approval identifiers and pinned contracts. Never trust client-asserted tenant or role. Fail closed on missing/stale authority; no public inference for protected data.
- No production activation, migration, remote execution, or credential changes are authorized by this document.
- Shared proposal: https://github.com/Ceoloo/aion-docs/blob/architecture/sovereign-platform-consolidation/architecture/agent-platform-consolidation.md
