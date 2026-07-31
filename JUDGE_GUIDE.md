# Judge Guide

Repository: https://github.com/junsenliu/dollar-callback-gate-2026

Upstream CALL-E Skill PR:
https://github.com/CALLE-AI/awesome-phone-call-agents/pull/54

## Safe local path

```powershell
git clone https://github.com/junsenliu/dollar-callback-gate-2026.git
Set-Location dollar-callback-gate-2026
npm.cmd run verify
```

No key, dependency installation, or phone call is needed. The command runs
syntax checks, the no-network test suite, and a masked preview.

The tests verify that:

- the preview cannot invoke CALL-E
- only the official API origin or loopback can receive the key
- the request uses the documented `/v1/calls` contract and an idempotency key
- provider error bodies and raw call text are omitted from output
- an ambiguous create response is fail-closed
- a wrong recipient, failed call, or malformed decision remains `unknown`
- the destructive action remains blocked for every result

## Optional live path

The live path requires a CALL-E key, a private input containing the phone number
of a recipient who explicitly consented, and the exact phrase
`CALL_OWNER_ONCE`. It creates a real external call and may consume credits.

Follow the hidden-key procedure in [README.md](README.md#real-call-e-integration).
The public example contains a reserved fictional number and must never be used
for a live call.

## Expected live result

The CLI polls the created call to a terminal state and prints only:

```json
{
  "requestId": "redacted-request-id",
  "callId": "provider-call-id",
  "providerStatus": "completed",
  "reachedIntendedOwner": true,
  "ownerDecision": "stop",
  "actionRemainsBlocked": true
}
```

It does not print the phone number, transcript, free-form notes, or provider
error body.
