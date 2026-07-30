# Judge guide

Repository: https://github.com/junsenliu/dollar-callback-gate-2026

## Safe local path

```powershell
git clone https://github.com/junsenliu/dollar-callback-gate-2026.git
Set-Location dollar-callback-gate-2026
npm.cmd test
npm.cmd run preview
```

No key, package installation, or phone call is needed. The preview demonstrates the masking, local consent validation, and exact one-time confirmation gate. Its test suite proves a preview cannot invoke CALL-E.

The optional live path requires a separately configured CALL-E key, a consenting test recipient, and the exact phrase `CALL_OWNER_ONCE`. It is intentionally excluded from the standard judge path because it causes a real external call request.
