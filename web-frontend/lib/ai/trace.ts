import { createHash } from 'node:crypto';

/**
 * Redacted request traces for the AI routes (plan EP-23): one JSON line per request on the server log,
 * for errors, cost, latency and refusals. Never the question, answer, photo, recording, profile, IP or
 * user id: the user is a salted hash that changes every India day, enough to count distinct users and
 * spot a runaway client, not to follow a person. Turn off with AI_TRACE=false.
 */

export type TraceRoute = 'chat' | 'photo' | 'transcribe' | 'speak';
export type TraceOutcome =
  /** The model was called and something was delivered. */
  | 'answered'
  /** A free reply: guide text, a clarifying question, a retake request, "not found". */
  | 'free'
  /** Refused before any spend: bad input, no consent, daily limit, not found. */
  | 'refused'
  /** The provider or a store failed; the user got the "unavailable" message. */
  | 'failed';

export type TraceFields = {
  /** Short machine reason, e.g. 'user-limit', 'format', 'clarify-state', 'retake'. Never user text. */
  reason?: string;
  intent?: string;
  language?: string;
  tokens?: number;
  /** HTTP status of the reply. */
  status?: number;
};

const ALLOWED_REASON = /^[a-z0-9-]{1,40}$/;

/** Salted with the day so the hash cannot be joined across days or with other systems. */
export function userTag(userId: string, now = new Date()): string {
  const day = new Date(now.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const salt = process.env.AI_TRACE_SALT || 'kisaan-ai';
  return createHash('sha256').update(salt + ':' + day + ':' + userId).digest('hex').slice(0, 12);
}

export type TraceLine = TraceFields & { kind: 'ai-trace'; route: TraceRoute; outcome: TraceOutcome; ms: number; user: string; at: string };

/** Starts timing a request; call the returned function once with how it ended. */
export function startTrace(
  route: TraceRoute,
  userId: string,
  write: (line: string) => void = (l) => console.info(l),
  started = Date.now(),
) {
  let ended = false;
  return (outcome: TraceOutcome, fields: TraceFields = {}): TraceLine | undefined => {
    if (ended || process.env.AI_TRACE === 'false') return undefined;
    ended = true;
    const line: TraceLine = {
      kind: 'ai-trace',
      at: new Date().toISOString(),
      route,
      outcome,
      ms: Date.now() - started,
      user: userTag(userId),
      ...(fields.reason && ALLOWED_REASON.test(fields.reason) ? { reason: fields.reason } : {}),
      ...(fields.intent && ALLOWED_REASON.test(fields.intent) ? { intent: fields.intent } : {}),
      ...(fields.language && /^(en|hi|pa)$/.test(fields.language) ? { language: fields.language } : {}),
      ...(Number.isFinite(fields.tokens) ? { tokens: Math.max(0, Math.round(fields.tokens!)) } : {}),
      ...(Number.isInteger(fields.status) ? { status: fields.status } : {}),
    };
    try {
      write(JSON.stringify(line));
    } catch {
      /* logging never breaks a request */
    }
    return line;
  };
}

/** What a route notes while it runs; the wrapper turns it into one trace line. */
export type TraceNote = TraceFields & { user?: string };

/**
 * Wraps a JSON route: the outcome comes from the reply (5xx failed, 4xx refused, 2xx answered when
 * tokens were spent, otherwise free). Requests stopped before sign-in carry no user and are not traced.
 */
export function traced<A extends unknown[]>(
  route: TraceRoute,
  handler: (note: TraceNote, ...args: A) => Promise<Response>,
  write?: (line: string) => void,
) {
  return async (...args: A): Promise<Response> => {
    const note: TraceNote = {};
    const started = Date.now();
    const end = () => (note.user ? startTrace(route, note.user, write, started) : undefined);
    let res: Response;
    try {
      res = await handler(note, ...args);
    } catch (e) {
      end()?.('failed', { ...note, reason: note.reason ?? 'exception', status: 500 });
      throw e;
    }
    const outcome: TraceOutcome =
      res.status >= 500 ? 'failed' : res.status >= 400 ? 'refused' : (note.tokens ?? 0) > 0 ? 'answered' : 'free';
    end()?.(outcome, { ...note, status: res.status });
    return res;
  };
}
