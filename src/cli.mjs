import { readFile } from 'node:fs/promises';
import { authorizeOneTimeCall, createCallbackPlan } from './callback-gate.mjs';
import { CalleApi } from './calle-api.mjs';

const [, , command, file, confirmation] = process.argv;
if (!['--preview', '--call'].includes(command) || !file) {
  console.error('Usage: node src/cli.mjs --preview <request.json> | --call <request.json> CALL_OWNER_ONCE');
  process.exit(1);
}

const request = JSON.parse(await readFile(file, 'utf8'));
const plan = createCallbackPlan(request);
if (!plan.ok) {
  console.error(JSON.stringify(plan, null, 2));
  process.exit(2);
}

if (command === '--preview') {
  console.log(JSON.stringify(plan, null, 2));
  process.exit(0);
}

const authorization = authorizeOneTimeCall(plan, confirmation);
const client = new CalleApi({ apiKey: process.env.CALLE_API_KEY, baseUrl: process.env.CALLE_BASE_URL });
const result = await client.createCallback({ authorization, recipientPhone: request.recipient.phone });
console.log(JSON.stringify(result, null, 2));
