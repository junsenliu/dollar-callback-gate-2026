import { readFile } from 'node:fs/promises';
import { authorizeOneTimeCall, createCallbackPlan } from './callback-gate.mjs';
import { CalleApi, CalleApiError, summarizeCall } from './calle-api.mjs';

const [, , command, file, confirmation] = process.argv;
if (!['--preview', '--call'].includes(command) || !file) {
  console.error('Usage: node src/cli.mjs --preview <request.json> | --call <request.json> CALL_OWNER_ONCE');
  process.exit(1);
}

function boundedInteger(value, fallback, minimum, maximum) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`Expected an integer between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

try {
  const request = JSON.parse(await readFile(file, 'utf8'));
  const plan = createCallbackPlan(request);
  if (!plan.ok) {
    console.error(JSON.stringify(plan, null, 2));
    process.exit(2);
  }

  if (command === '--preview') {
    console.log(JSON.stringify({ ...plan, networkRequestMade: false, actionRemainsBlocked: true }, null, 2));
    process.exit(0);
  }

  if (request.recipient.phone === '+15550102020') {
    throw new Error('The reserved example number cannot be used for a live call. Create a git-ignored private request with a consenting recipient.');
  }
  const authorization = authorizeOneTimeCall(plan, confirmation);
  const client = new CalleApi({
    apiKey: process.env.CALLE_API_KEY,
    baseUrl: process.env.CALLE_BASE_URL || undefined
  });
  const created = await client.createCallback({ authorization, recipientPhone: request.recipient.phone });
  const completed = await client.waitForResult(created.id, {
    timeoutMs: boundedInteger(process.env.CALLE_WAIT_TIMEOUT_MS, 240_000, 1_000, 300_000),
    intervalMs: boundedInteger(process.env.CALLE_POLL_INTERVAL_MS, 5_000, 500, 30_000)
  });
  console.log(JSON.stringify(summarizeCall(completed, request.requestId), null, 2));
} catch (error) {
  const safeFailure = {
    status: 'failed_closed',
    code: error instanceof CalleApiError ? error.code : 'local_error',
    httpStatus: error instanceof CalleApiError ? error.status : null,
    ambiguousProviderState: error instanceof CalleApiError ? error.ambiguous : false,
    message: error instanceof Error ? error.message : 'Unknown local error.',
    actionRemainsBlocked: true
  };
  console.error(JSON.stringify(safeFailure, null, 2));
  process.exit(3);
}
