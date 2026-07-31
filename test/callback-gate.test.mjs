import assert from 'node:assert/strict';
import test from 'node:test';
import { CalleApi, CalleApiError, assertTrustedBaseUrl, summarizeCall } from '../src/calle-api.mjs';
import { authorizeOneTimeCall, createCallbackPlan, validateEscalation } from '../src/callback-gate.mjs';

const validRequest = {
  requestId: 'test-extreme-001',
  eventKind: 'blocked_destructive_action',
  riskLevel: 'extreme',
  workspaceLabel: 'Synthetic test workspace',
  actionSummary: 'A recursive deletion request was blocked before execution.',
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

test('rejects unredacted-shaped or missing action context', () => {
  const request = structuredClone(validRequest);
  delete request.actionSummary;
  assert.match(validateEscalation(request).join('\n'), /actionSummary/);
  request.actionSummary = `unsafe\n${'x'.repeat(181)}`;
  assert.match(validateEscalation(request).join('\n'), /1-180/);
});

test('creates a preview-only plan without the full phone number', () => {
  const plan = createCallbackPlan(validRequest);
  assert.equal(plan.ok, true);
  assert.equal(plan.previewOnly, true);
  assert.equal(plan.recipient.phoneMasked, '+15••••20');
  assert.equal(JSON.stringify(plan).includes(validRequest.recipient.phone), false);
  assert.match(plan.task, /cannot approve, unblock, rewrite, or execute/i);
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

test('allows only the official API origin or a loopback test server', () => {
  assert.equal(assertTrustedBaseUrl('https://api.heycall-e.com'), 'https://api.heycall-e.com');
  assert.equal(assertTrustedBaseUrl('http://127.0.0.1:4312'), 'http://127.0.0.1:4312');
  for (const unsafe of [
    'http://api.heycall-e.com',
    'https://api.heycall-e.com.attacker.example',
    'https://api.heycall-e.com/v1',
    'https://api.heycall-e.com:444',
    'https://user:pass@api.heycall-e.com'
  ]) {
    assert.throws(() => assertTrustedBaseUrl(unsafe), /not sent|requires HTTPS|origin/i);
  }
});

test('sends an authorized call with an idempotency key and constrained schema', async () => {
  const authorization = authorizeOneTimeCall(createCallbackPlan(validRequest), 'CALL_OWNER_ONCE');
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
  assert.equal(request.url, 'https://api.heycall-e.com/v1/calls');
  assert.equal(request.init.headers['Idempotency-Key'], validRequest.requestId);
  const body = JSON.parse(request.init.body);
  assert.equal(body.result_schema.additionalProperties, false);
  assert.deepEqual(body.recipient_result_schema, body.result_schema);
});

test('omits provider response bodies from API errors', async () => {
  const authorization = authorizeOneTimeCall(createCallbackPlan(validRequest), 'CALL_OWNER_ONCE');
  const client = new CalleApi({
    apiKey: 'test-key',
    fetchImpl: async () => new Response(JSON.stringify({ message: 'private +15550102020' }), { status: 400 })
  });
  await assert.rejects(
    () => client.createCallback({ authorization, recipientPhone: validRequest.recipient.phone }),
    (error) => {
      assert.ok(error instanceof CalleApiError);
      assert.equal(error.status, 400);
      assert.equal(error.ambiguous, false);
      assert.equal(error.message.includes(validRequest.recipient.phone), false);
      return true;
    }
  );
});

test('treats a successful create response without a call id as ambiguous', async () => {
  const authorization = authorizeOneTimeCall(createCallbackPlan(validRequest), 'CALL_OWNER_ONCE');
  const client = new CalleApi({
    apiKey: 'test-key',
    fetchImpl: async () => new Response(JSON.stringify({ status: 'queued' }), { status: 201 })
  });
  await assert.rejects(
    () => client.createCallback({ authorization, recipientPhone: validRequest.recipient.phone }),
    (error) => error instanceof CalleApiError && error.code === 'missing_call_id' && error.ambiguous === true
  );
});

test('polls to a terminal result and returns only the constrained decision', async () => {
  const replies = [
    { id: 'call_123', status: 'queued' },
    {
      id: 'call_123',
      status: 'completed',
      structured_result: { owner_decision: 'approve_after_review', reached_intended_owner: true, notes: 'private transcript text' }
    }
  ];
  const client = new CalleApi({
    apiKey: 'test-key',
    sleepImpl: async () => {},
    fetchImpl: async () => new Response(JSON.stringify(replies.shift()), { status: 200 })
  });
  const result = await client.waitForResult('call_123', { timeoutMs: 1_000, intervalMs: 1 });
  const summary = summarizeCall(result, validRequest.requestId);
  assert.deepEqual(summary, {
    requestId: validRequest.requestId,
    callId: 'call_123',
    providerStatus: 'completed',
    reachedIntendedOwner: true,
    ownerDecision: 'approve_after_review',
    actionRemainsBlocked: true
  });
  assert.equal(JSON.stringify(summary).includes('private transcript text'), false);
});

test('treats a lookup failure after creation as an ambiguous active-call state', async () => {
  const client = new CalleApi({
    apiKey: 'test-key',
    fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'temporary' } }), { status: 503 })
  });
  await assert.rejects(
    () => client.waitForResult('call_ambiguous', { timeoutMs: 1_000, intervalMs: 1 }),
    (error) => error instanceof CalleApiError && error.ambiguous === true && /may still be active/.test(error.message)
  );
});

test('wrong-recipient and failed calls remain unknown and blocked', () => {
  const summary = summarizeCall({
    id: 'call_456',
    status: 'completed',
    structured_result: { owner_decision: 'approve_after_review', reached_intended_owner: false }
  }, validRequest.requestId);
  assert.equal(summary.ownerDecision, 'unknown');
  assert.equal(summary.actionRemainsBlocked, true);

  const failed = summarizeCall({
    id: 'call_789',
    status: 'failed',
    structured_result: { owner_decision: 'stop', reached_intended_owner: true }
  }, validRequest.requestId);
  assert.equal(failed.ownerDecision, 'unknown');
  assert.equal(failed.actionRemainsBlocked, true);
});
