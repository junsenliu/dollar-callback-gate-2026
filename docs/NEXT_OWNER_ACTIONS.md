# Next owner actions: CALL-E

## 1. Configure a dedicated test key

Create a CALL-E API key only for this competition project. Keep it in the current PowerShell session or an ignored `.env.local`; never paste it into source, screenshots, commits, or Devpost.

```powershell
$env:CALLE_API_KEY = '<your-call-e-key>'
```

## 2. Use an explicit consenting test recipient

Replace the reserved synthetic example number only with a number owned by you or a person who has clearly agreed to receive this exact demonstration call. Do not test on a customer, unrelated contact, emergency line, or a number obtained from a data source.

## 3. Record the live path

First run the preview:

```powershell
npm.cmd run preview
```

Then, only after checking the generated task and recipient, make exactly one live request:

```powershell
node src/cli.mjs --call <your-consenting-request.json> CALL_OWNER_ONCE
```

This is an external side effect and may consume CALL-E credits. The call's result must not unblock any destructive action.

## 4. Upstream contribution and public submission

Publish only this isolated repository, open the required PR to `CALLE-AI/awesome-phone-call-agents` using [UPSTREAM_PR_DRAFT.md](UPSTREAM_PR_DRAFT.md), then add the PR URL, public video, public repository, and English description to Devpost.
