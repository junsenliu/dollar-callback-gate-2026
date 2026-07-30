# Proposed upstream contribution: Dollar Consent-First Callback

Target: `CALLE-AI/awesome-phone-call-agents`

## Contribution summary

Add `dollar-consent-first-callback`, a reusable safety pattern for agent-triggered callbacks after an already-blocked extreme-risk action. The contribution provides:

- local consent and identity checks;
- preview-first workflow with masked phone numbers;
- explicit one-time authorization;
- idempotency and constrained response schema;
- a rule that the call cannot grant destructive execution permission.

## Review notes

- The example contains only a reserved synthetic number.
- The implementation is dependency-free Node.js and easy to inspect.
- The default path cannot make a network request.
- A real CALL-E request requires a separately configured `CALLE_API_KEY`, an explicit confirmation phrase, and a consenting recipient.

## Before opening the pull request

1. Publish this isolated repository; do not use or expose Dollar Steam source.
2. Run `npm.cmd test` and include the output in the PR description.
3. Add the contribution in the exact format requested by the upstream repository's current contribution guide.
4. Link the public repository and explain that the workflow is not appropriate for emergencies or sensitive-data escalation.
