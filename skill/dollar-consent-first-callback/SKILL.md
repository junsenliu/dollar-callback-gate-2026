---
name: dollar-consent-first-callback
description: Plan a narrowly scoped CALL-E callback when Dollar blocks an extreme-risk developer action and the project owner has opted in.
---

# Dollar Consent-First Callback

Use this pattern only after a local safety gate has blocked an **extreme-risk** action and a known project owner has explicitly opted in to receive a callback.

## Safety contract

1. Validate the event, owner relationship, E.164 phone number, recorded consent, workspace label, and idempotency key locally.
2. Generate a **preview** first. A preview must mask the phone number and make no network request.
3. Show the owner the exact task and require the literal confirmation `CALL_OWNER_ONCE` before creating a CALL-E call.
4. Call only the consenting owner. Do not call emergency services, unknown third parties, or a recipient whose identity is uncertain.
5. Do not put credentials, source files, secrets, payment data, protected health data, or personal data in the task, metadata, or result schema.
6. The callback asks only whether work should stop or proceed after review. It never grants an agent permission to take a destructive action.
7. Keep each request idempotent, log the call ID locally, and provide a cancellation path through the CALL-E API before a call is connected when available.

## Required input

```json
{
  "requestId": "unique-per-escalation",
  "eventKind": "blocked_destructive_action",
  "riskLevel": "extreme",
  "workspaceLabel": "safe project label only",
  "recipient": {
    "phone": "+15550102020",
    "relationship": "consenting project owner",
    "consentRecordedAt": "ISO-8601 timestamp"
  },
  "secretValues": []
}
```

Read [the safety checklist](references/safety-checklist.md) before allowing a real call.
