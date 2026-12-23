# AION Agent OS

Governed agent execution environment; Core remains authorization authority and Runtime remains canonical ingress.

**Status: experimental.** The only executable increment here is a synthetic UHP compatibility fixture. It cannot run models, tools, shell commands, arbitrary prompts, remote nodes, or external mutations. No production deployment is authorized.

## Local fixture

Node.js 22.13+ (built-in SQLite); run `node --test fixtures/uhp/fixture.test.mjs`.

Create a private directory and generate a random fixture-only token. Set `AION_ENVIRONMENT=local`, `AION_FIXTURE_ENABLED=true`, `AION_FIXTURE_DB` to a private local file, and `AION_FIXTURE_TOKEN` to the generated token, then run `node fixtures/uhp/fixture.mjs`. The service binds only to 127.0.0.1:8789. Use disposable data only.

The fixture implements the existing Runtime UHP provider's harness discovery and nonstreaming response routes, accepts only the fixed synthetic input `aion.fixture.smoke.v1`, and requires an idempotency key. Duplicate identical requests return the same persisted response after restart; changed payload under the same key is rejected. This is not a production execution grant or tenant isolation implementation.

## Architecture and gates

- [Production foundation](docs/architecture/production-foundation.md)
- [Master architecture review](https://github.com/Ceoloo/aion-docs/pull/116)

Next: verify with actual pinned Core/Runtime on disposable Postgres, confirm denied/pending commands never dispatch, then connect Compute's read-only inspection and implement real grants/leases under separate review. Hermes, model inference and distributed dispatch remain disabled.
