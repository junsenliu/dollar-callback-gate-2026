# CALL-E Devpost draft

## Title

Dollar Callback Gate — Consent-First Safety Escalation

## One-line summary

When Dollar blocks an extreme-risk developer-agent action, a local, consent-first gate can ask the verified project owner one question by CALL-E: stop work, or keep it blocked for review.

## Description

Dollar Callback Gate is a deliberately narrow CALL-E adapter for a difficult operational moment: an AI coding agent proposes an extreme-risk action while its owner is unavailable. It does not make the action safe, execute it, or replace local approvals. Instead, it converts an already-blocked local safety event into a tightly constrained, opt-in callback workflow.

The adapter locally validates that the event is extreme, the recipient is the consenting project owner, and the request has an idempotency key. It then produces a dry-run preview that masks the phone number and sends nothing to CALL-E. Only after the owner sees the task and explicitly confirms `CALL_OWNER_ONCE` does the runtime use CALL-E's `POST /v1/calls` endpoint. The script asks only whether work should stop or remain blocked pending review. Sensitive source content, credentials, and secrets are excluded by design.

CALL-E is the runtime communication layer. The deterministic local gate remains responsible for safety classification, consent validation, and fail-closed behavior.

## Demo sequence (under 3 minutes)

1. Show a synthetic extreme-risk event and run the local preview.
2. Point out the masked number, explicit consent timestamp, and no-network preview mode.
3. Show tests proving preview cannot invoke CALL-E.
4. With a consenting demonstration recipient, show the exact confirmation phrase and the resulting CALL-E request status.
5. Explain that the callback outcome cannot unblock the original action.

## Submission checklist

- [ ] Public GitHub repository with this source and MIT license.
- [ ] Live CALL-E request recorded with a consenting demonstration recipient.
- [ ] Public video under three minutes.
- [ ] Pull request URL for `CALLE-AI/awesome-phone-call-agents`.
- [ ] Devpost description, repository URL, video URL, and the email linked to the CALL-E account.
- [ ] Confirm relevant CALL-E and Devpost terms at submission time.
