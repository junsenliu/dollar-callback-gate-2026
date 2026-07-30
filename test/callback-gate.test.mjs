import assert from 'node:assert/strict';
import test from 'node:test';
import { CalleApi } from '../src/calle-api.mjs';
import { authorizeOneTimeCall, createCallbackPlan, validateEscalation } from '../src/callback-gate.mjs';

const validRequest = {
  requestId: 'test-extreme-001',
  eventKind: 'blocked_destructive_action',
  riskLevel: 'extreme',
  workspaceLabel: 'Synthetic test workspace',
  recipient: {
    phone: '+15550102020',
    relationship: 'consenting project owner',
    consentRecordedAt: '2026-07-30T00:00:00.000Z'
  },
  secretValues: []
};

test('rejects a callback request without recorded recipient consent', () => {
  const request = structuredClone(validRequest);
  delete request.recipient.consentRecordedAt;
  assert.match(validateEscalation(request).join('\n'), /consent/i);
});

test('creates a preview-only plan and never includes the full phone number', () => {
  const plan = createCallbackPlan(validRequest);
  assert.equal(plan.ok, true);
  assert.equal(plan.previewOnly, true);
  assert.equal(plan.recipient.phoneMasked, '+15••••20');
  assert.equal(JSON.stringify(plan).includes(validRequest.recipient.phone), false);
});

test('requires the exact confirmation phrase before authorization', () => {
  const plan = createCallbackPlan(validRequest);
  assert.throws(() => authorizeOneTimeCall(plan, 'yes'), /Explicit confirmation/);
  const authorization = authorizeOneTimeCall(plan, 'CALL_OWNER_ONCE');
  assert.equal(authorization.previewOnly, false);
  assert.ok(authorization.authorizedAt);
});

test('does not invoke CALL-E while a plan remains in preview', async () => {
  const plan = createCallbackPlan(validRequest);
  let invoked = false;
  const client = new CalleApi({
    apiKey: 'test-key',
    fetchImpl: async () => {
      invoked = true;
      return new Response(JSON.stringify({ id: 'should-not-exist' }), { status: 200 });
    }
  });
  await assert.rejects(
    () => client.createCallback({ authorization: plan, recipientPhone: validRequest.recipient.phone }),
    /preview plus explicit/i
  );
  assert.equal(invoked, false);
});

test('sends an authorized call with an idempotency key and constrained schema', async () => {
  const plan = createCallbackPlan(validRequest);
  const authorization = authorizeOneTimeCall(plan, 'CALL_OWNER_ONCE');
  let request;
  const client = new CalleApi({
    apiKey: 'test-key',
    fetchImpl: async (url, init) => {
      request = { url, init };
      return new Response(JSON.stringify({ id: 'call_123', status: 'queued' }), { status: 201 });
    }
  });
  const result = await client.createCallback({ authorization, recipientPhone: validRequest.recipient.phone });
  assert.equal(result.id, 'call_123');
  assert.equal(request.init.headers['Idempotency-Key'], validRequest.requestId);
  assert.equal(JSON.parse(request.init.body).result_schema.additionalProperties, false);
});
