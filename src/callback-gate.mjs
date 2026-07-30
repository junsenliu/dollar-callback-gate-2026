const E164 = /^\+[1-9]\d{7,14}$/;
const ALLOWED_EVENT_KINDS = new Set(['extreme_safety_escalation', 'blocked_destructive_action']);

export function maskPhone(phone) {
  if (typeof phone !== 'string' || phone.length < 5) return 'invalid';
  return `${phone.slice(0, 3)}••••${phone.slice(-2)}`;
}

export function validateEscalation(input) {
  const issues = [];
  if (!input || typeof input !== 'object') issues.push('A callback request object is required.');
  if (!ALLOWED_EVENT_KINDS.has(input?.eventKind)) issues.push('Only blocked or extreme safety events may request a callback.');
  if (input?.riskLevel !== 'extreme') issues.push('Only extreme risk events may request a callback.');
  if (!E164.test(input?.recipient?.phone ?? '')) issues.push('recipient.phone must be an E.164 phone number.');
  if (!input?.recipient?.consentRecordedAt) issues.push('Recipient consent must be recorded before planning a call.');
  if (!input?.recipient?.relationship?.trim()) issues.push('The recipient relationship must be explicit.');
  if (!input?.workspaceLabel?.trim()) issues.push('workspaceLabel is required.');
  if (!input?.requestId?.trim()) issues.push('requestId is required for idempotency.');
  if (input?.secretValues?.length) issues.push('Secret values are never permitted in a callback request.');
  return issues;
}

export function createCallbackPlan(input) {
  const issues = validateEscalation(input);
  if (issues.length) return { ok: false, issues };

  const task = [
    'You are placing an opt-in safety escalation callback to the project owner.',
    `The Dollar safety gate blocked an extreme-risk action in workspace "${input.workspaceLabel}".`,
    'Ask whether the owner wants the agent work stopped or approved after review.',
    'Do not request credentials, source code, secrets, payment data, health information, or emergency assistance.',
    'If the person is not the intended owner, end the call without sharing details.'
  ].join(' ');

  return {
    ok: true,
    previewOnly: true,
    confirmationRequired: 'CALL_OWNER_ONCE',
    requestId: input.requestId,
    recipient: { phoneMasked: maskPhone(input.recipient.phone), relationship: input.recipient.relationship },
    task,
    resultSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['owner_decision', 'reached_intended_owner'],
      properties: {
        owner_decision: { type: 'string', enum: ['stop', 'approve_after_review', 'unknown'] },
        reached_intended_owner: { type: 'boolean' },
        notes: { type: 'string' }
      }
    }
  };
}

export function authorizeOneTimeCall(plan, confirmation) {
  if (!plan?.ok || !plan.previewOnly) throw new Error('A valid callback preview is required.');
  if (confirmation !== plan.confirmationRequired) {
    throw new Error(`Explicit confirmation ${plan.confirmationRequired} is required before a real call.`);
  }
  return { ...plan, previewOnly: false, authorizedAt: new Date().toISOString() };
}
