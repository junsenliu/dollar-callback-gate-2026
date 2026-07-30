# Callback safety checklist

- Confirm the risk is locally classified as `extreme`; a model may explain it but may not upgrade risk or authorize a call.
- Confirm the recipient has already consented to this type of contact and is the current project owner.
- Display a dry-run preview with a masked number before enabling the one-time confirmation.
- Keep the spoken task factual, short, and free of sensitive project content.
- Use the caller's verified business identity where required by applicable law and the recipient's jurisdiction.
- Do not use this workflow for emergencies, healthcare, legal advice, debt collection, surveillance, or impersonation.
- If identity is uncertain or the call reaches someone else, end immediately without disclosing details.
- Record the decision as `stop`, `approve_after_review`, or `unknown`; `approve_after_review` still requires the normal local approval flow.
- Support cancellation or an immediate stop before connection whenever the provider supports it.
