export const DEFAULT_BASE_URL = 'https://api.heycall-e.com';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const TERMINAL_STATUSES = new Set(['completed', 'failed', 'canceled']);
const DECISIONS = new Set(['stop', 'approve_after_review', 'unknown']);

export class CalleApiError extends Error {
  constructor(code, message, { status = null, ambiguous = false } = {}) {
    super(message);
    this.name = 'CalleApiError';
    this.code = code;
    this.status = status;
    this.ambiguous = ambiguous;
  }
}

export function assertTrustedBaseUrl(baseUrl = DEFAULT_BASE_URL) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error('CALLE_BASE_URL must be a valid URL. CALLE_API_KEY was not sent.');
  }

  const host = url.hostname.toLowerCase().replace(/^\[(.*)\]$/, '$1');
  const isLoopback = LOOPBACK_HOSTS.has(host);
  const isOfficial = host === 'api.heycall-e.com';
  if (!isLoopback && !isOfficial) {
    throw new Error('CALLE_BASE_URL must use the official CALL-E API host or a loopback test server. CALLE_API_KEY was not sent.');
  }
  if (isOfficial && url.protocol !== 'https:') {
    throw new Error('The official CALL-E API requires HTTPS. CALLE_API_KEY was not sent.');
  }
  if (isOfficial && url.origin !== DEFAULT_BASE_URL) {
    throw new Error('CALLE_BASE_URL must be the exact official CALL-E API origin. CALLE_API_KEY was not sent.');
  }
  if (isLoopback && !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('A loopback CALL-E test server must use HTTP or HTTPS. CALLE_API_KEY was not sent.');
  }
  if (url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) {
    throw new Error('CALLE_BASE_URL must be an origin without credentials, path, query, or fragment. CALLE_API_KEY was not sent.');
  }
  return url.origin;
}

export class CalleApi {
  constructor({
    apiKey,
    baseUrl = DEFAULT_BASE_URL,
    fetchImpl = globalThis.fetch,
    sleepImpl = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
    requestTimeoutMs = 30_000
  } = {}) {
    if (!apiKey) throw new Error('CALLE_API_KEY is required for a real CALL-E call.');
    if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');
    this.baseUrl = assertTrustedBaseUrl(baseUrl);
    this.apiKey = apiKey;
    this.fetch = fetchImpl;
    this.sleep = sleepImpl;
    this.requestTimeoutMs = requestTimeoutMs;
  }

  async requestJson(path, { method = 'GET', body, idempotencyKey, createRequest = false } = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
    let response;
    try {
      response = await this.fetch(`${this.baseUrl}${path}`, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {})
        },
        ...(body ? { body: JSON.stringify(body) } : {})
      });
    } catch (error) {
      const timedOut = error?.name === 'AbortError';
      throw new CalleApiError(
        timedOut ? 'request_timeout' : 'transport_error',
        timedOut ? 'CALL-E request timed out; a create request may already have been accepted.' : 'CALL-E request failed before a response was received.',
        { ambiguous: createRequest }
      );
    } finally {
      clearTimeout(timeout);
    }

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const ambiguous = createRequest && (response.status === 408 || response.status === 409 || response.status >= 500);
      throw new CalleApiError(
        'api_error',
        `CALL-E request failed with HTTP ${response.status}; response body omitted.`,
        { status: response.status, ambiguous }
      );
    }
    if (!payload || typeof payload !== 'object') {
      throw new CalleApiError('invalid_response', 'CALL-E returned a non-JSON or empty response.', { status: response.status, ambiguous: createRequest });
    }
    return payload;
  }

  async createCallback({ authorization, recipientPhone, region = 'US', locale = 'en-US' }) {
    if (authorization?.previewOnly || !authorization?.authorizedAt) {
      throw new Error('A preview plus explicit one-time authorization is required before calling CALL-E.');
    }
    const payload = await this.requestJson('/v1/calls', {
      method: 'POST',
      createRequest: true,
      idempotencyKey: authorization.requestId,
      body: {
        task: authorization.task,
        recipients: [{ phones: [recipientPhone], region, locale }],
        result_schema: authorization.resultSchema,
        recipient_result_schema: authorization.resultSchema,
        metadata: { source: 'dollar-callback-gate', request_id: authorization.requestId }
      }
    });
    if (typeof payload.id !== 'string' || !payload.id) {
      throw new CalleApiError('missing_call_id', 'CALL-E accepted the request without a recognized call ID; do not retry with a new idempotency key.', {
        ambiguous: true
      });
    }
    return payload;
  }

  async getCall(callId) {
    if (typeof callId !== 'string' || !callId) throw new Error('callId is required.');
    return this.requestJson(`/v1/calls/${encodeURIComponent(callId)}`);
  }

  async waitForResult(callId, { timeoutMs = 240_000, intervalMs = 5_000 } = {}) {
    const startedAt = Date.now();
    const lookup = async () => {
      try {
        return await this.getCall(callId);
      } catch (error) {
        if (error instanceof CalleApiError) {
          throw new CalleApiError(error.code, `Unable to reconcile CALL-E call ${callId}; the call may still be active.`, {
            status: error.status,
            ambiguous: true
          });
        }
        throw error;
      }
    };
    let snapshot = await lookup();
    while (!TERMINAL_STATUSES.has(snapshot.status)) {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= timeoutMs) {
        throw new CalleApiError('wait_timeout', `Timed out waiting for CALL-E call ${callId}; the call may still be active.`, { ambiguous: true });
      }
      await this.sleep(Math.min(intervalMs, timeoutMs - elapsed));
      snapshot = await lookup();
    }
    return snapshot;
  }
}

export function summarizeCall(call, requestId) {
  const structured = call?.structured_result ?? call?.recipients?.[0]?.structured_result ?? {};
  const reachedIntendedOwner = structured?.reached_intended_owner === true;
  const candidate = DECISIONS.has(structured?.owner_decision) ? structured.owner_decision : 'unknown';
  const terminalSuccess = call?.status === 'completed';
  return {
    requestId,
    callId: typeof call?.id === 'string' ? call.id : null,
    providerStatus: typeof call?.status === 'string' ? call.status : 'unknown',
    reachedIntendedOwner,
    ownerDecision: terminalSuccess && reachedIntendedOwner ? candidate : 'unknown',
    actionRemainsBlocked: true
  };
}
