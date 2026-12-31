import { NextRequest, NextResponse } from 'next/server';
import { requireRule, RuleError, type Failure } from '../lib/room';
import { ROOM_TTL, normalizedCode, type Session } from '../lib/protocol';
import { create, makeKey, read, update, type Input } from './rooms';
import { getStore } from './store';

const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Cookie',
  'X-Robots-Tag': 'noindex',
};
const status: Partial<Record<Failure, number>> = {
  forbidden: 403,
  missing: 404,
  locked: 409,
  stale: 409,
  notReady: 409,
  full: 409,
  duplicate: 409,
  slow: 429,
  unavailable: 503,
};
const cookieName = (code: string) => 'shelf_' + code;
function withSession(req: NextRequest, session: Session, key: string) {
  const response = NextResponse.json(session, { headers });
  response.cookies.set(cookieName(session.code), key, {
    httpOnly: true,
    sameSite: 'lax',
    secure:
      req.nextUrl.protocol === 'https:' ||
      req.headers.get('x-forwarded-proto') === 'https' ||
      !!process.env.AMPLIFY_BACKEND_BRANCH_ARN,
    path: '/api/rooms/' + session.code,
    maxAge: ROOM_TTL,
  });
  return response;
}
function fail(err: unknown) {
  const code = err instanceof RuleError ? err.code : 'unavailable';
  if (!(err instanceof RuleError)) {
    // Never log book titles, session cookies, room snapshots or database strings.
    console.warn('ShelfKnot room request failed', err instanceof Error ? err.name : 'unknown');
  }
  return NextResponse.json({ error: code }, { headers, status: status[code] ?? 400 });
}
async function body(req: NextRequest): Promise<Input> {
  requireRule(req.headers.get('content-type')?.split(';')[0].trim() === 'application/json');
  const site = req.headers.get('sec-fetch-site');
  requireRule(!site || site === 'same-origin' || site === 'none', 'forbidden');
  const origin = req.headers.get('origin');
  if (origin) {
    let host = '';
    try {
      host = new URL(origin).host;
    } catch {
      throw new RuleError('forbidden');
    }
    requireRule(host === req.headers.get('host') || host === req.nextUrl.host, 'forbidden');
  }
  const stream = req.body?.getReader();
  requireRule(stream);
  const decoder = new TextDecoder();
  let bytes = 0,
    text = '';
  for (;;) {
    const part = await stream.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > 4096) {
      await stream.cancel();
      throw new RuleError('invalid');
    }
    text += decoder.decode(part.value, { stream: true });
  }
  try {
    const data = JSON.parse(text + decoder.decode());
    requireRule(data && typeof data === 'object' && !Array.isArray(data));
    return data;
  } catch {
    throw new RuleError('invalid');
  }
}

// A bounded, per-instance burst guard for the two write-heavy public actions.
// The service's own request limits still apply across instances.
const buckets = new Map<string, { until: number; used: number }>();
function limit(req: NextRequest, kind: 'create' | 'join') {
  const id =
    kind +
    ':' +
    (req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim().slice(0, 60) || 'local');
  const previous = buckets.get(id);
  if (!previous || previous.until < Date.now()) {
    if (buckets.size >= 2000) buckets.delete(buckets.keys().next().value!);
    buckets.set(id, { until: Date.now() + 60000, used: 1 });
  } else requireRule(++previous.used <= (kind === 'create' ? 30 : 96), 'slow');
}

export async function createRoom(req: NextRequest) {
  try {
    const data = await body(req);
    limit(req, 'create');
    const key = makeKey();
    return withSession(req, await create(await getStore(), data, key), key);
  } catch (err) {
    return fail(err);
  }
}
export async function roomRequest(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    requireRule(code.length === 12 && code === normalizedCode(code), 'missing');
    const key = req.cookies.get(cookieName(code))?.value ?? '';
    if (req.method === 'GET') {
      const result = await read(await getStore(), code, key);
      if ('revision' in result && String(result.revision) === req.headers.get('x-shelf-revision'))
        return new NextResponse(null, { status: 204, headers });
      return NextResponse.json(result, { headers });
    }
    const data = await body(req);
    if (data.join === true) limit(req, 'join');
    const store = await getStore();
    let sessionKey = key;
    if (data.join === true) {
      if (key) {
        const existing = await read(store, code, key);
        if ('actor' in existing) return NextResponse.json(existing, { headers });
      }
      // Never adopt an unknown, caller-supplied cookie as a new identity.
      sessionKey = makeKey();
    }
    const session = await update(store, code, sessionKey, data);
    return data.join === true
      ? withSession(req, session, sessionKey)
      : NextResponse.json(session, { headers });
  } catch (err) {
    return fail(err);
  }
}
