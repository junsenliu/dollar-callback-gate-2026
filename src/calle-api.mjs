const DEFAULT_BASE_URL = 'https://api.heycall-e.com';

export class CalleApi {
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, fetchImpl = globalThis.fetch } = {}) {
    if (!apiKey) throw new Error('CALLE_API_KEY is required for a real CALL-E call.');
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.fetch = fetchImpl;
  }

  async createCallback({ authorization, recipientPhone, region = 'US', locale = 'en-US' }) {
    if (authorization?.previewOnly || !authorization?.authorizedAt) {
      throw new Error('A preview plus explicit one-time authorization is required before calling CALL-E.');
    }
    const response = await this.fetch(`${this.baseUrl}/v1/calls`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': authorization.requestId
      },
      body: JSON.stringify({
        task: authorization.task,
        recipients: [{ phones: [recipientPhone], region, locale }],
        result_schema: authorization.resultSchema,
        recipient_result_schema: authorization.resultSchema,
        metadata: { source: 'dollar-callback-gate', request_id: authorization.requestId }
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`CALL-E call creation failed (${response.status}): ${payload.message ?? 'Unknown error'}`);
    return payload;
  }

  async getCall(callId) {
    const response = await this.fetch(`${this.baseUrl}/v1/calls/${encodeURIComponent(callId)}`, {
      headers: { Authorization: `Bearer ${this.apiKey}` }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`CALL-E call lookup failed (${response.status}): ${payload.message ?? 'Unknown error'}`);
    return payload;
  }
}
