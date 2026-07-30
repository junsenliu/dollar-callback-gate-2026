# Dollar Callback Gate

An isolated, consent-first CALL-E adapter for one narrow case: Dollar's local safety gate blocks an **extreme-risk** developer action, and a consenting project owner may choose to receive a short callback asking whether work should stop or remain blocked for review.

This repository is a new competition prototype created on 2026-07-30. It contains no Dollar Steam source code, no desktop-pet assets, no user data, and no production credentials.

## Why this exists

Developer-agent safety often fails at the handoff between a local safety event and an unavailable owner. Dollar Callback Gate makes that escalation inspectable and opt-in:

1. A deterministic local gate supplies an already-blocked `extreme` event.
2. The adapter validates consent and produces a masked, local-only preview.
3. The owner explicitly types `CALL_OWNER_ONCE` to enable exactly one CALL-E request.
4. CALL-E asks only whether work should stop or stay blocked pending review.
5. The callback result never bypasses Dollar's normal local approval or recovery controls.

## Quick start: safe preview

Requires Node.js 22+; no package installation and no API key are needed.

```powershell
npm.cmd test
npm.cmd run preview
```

The example uses a reserved synthetic US number. It is **not** a number to call.

## Real CALL-E integration

This project uses the official CALL-E REST endpoint at runtime only when all local safeguards have passed.

```powershell
Copy-Item .env.example .env.local
# Set CALLE_API_KEY in your current shell; do not commit it.
$env:CALLE_API_KEY = 'your-key'
node src/cli.mjs --call examples/safety-escalation.json CALL_OWNER_ONCE
```

The `--call` command creates a real external phone-call request and may consume CALL-E credits. Before using it, replace the synthetic example with a number belonging to a person who has given explicit consent. A live call is deliberately not made by tests or demos.

## Safety boundaries

- Default mode is preview-only; preview makes no network request.
- Only `extreme` safety events are eligible; normal warnings cannot create a callback plan.
- A request must have recorded consent, a relationship, an E.164 number, and an idempotency key.
- The plan masks the phone number and rejects supplied secret values.
- The exact one-time phrase is required locally before the CALL-E client is instantiated for a real call.
- The outcome is advisory: `stop`, `approve_after_review`, or `unknown`. It cannot execute or unblock the original risky action.

See the reusable [consent-first callback skill](skill/dollar-consent-first-callback/SKILL.md) and its [safety checklist](skill/dollar-consent-first-callback/references/safety-checklist.md).

## Project structure

```text
src/callback-gate.mjs  local validation, preview, and one-time authorization
src/calle-api.mjs      minimal official CALL-E API client
src/cli.mjs            preview / deliberately explicit real-call command
test/                  no-network safety tests
skill/                 proposed reusable contribution for CALL-E agents
docs/                  submission and upstream-contribution drafts
```

## Status and limitations

- The local safety and API-contract tests are complete and run without a provider account.
- A live CALL-E call must be demonstrated after the owner configures their API key and a consenting test recipient; no key or telephone recipient is bundled.
- This is not an emergency, authentication, payment, medical, or legal workflow.
- A follow-up submission will include the required upstream pull-request URL to `CALLE-AI/awesome-phone-call-agents` once the repository has been published and reviewed.

## License

[MIT](LICENSE)
