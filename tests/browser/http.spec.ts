import {
  test,
  expect,
  request as api,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';
import type { Session } from '../../lib/protocol';
import { byId } from '../../lib/room';
import { MAX_READERS } from '../../lib/matching';

// These tests open many local practice seats. They never issue a batch
// against a published site or another person's room.
test.beforeEach(({ browserName, baseURL }) => {
  test.skip(
    browserName !== 'chromium' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL!).hostname),
    'One local API run per suite',
  );
});

const root = '/api/rooms';
const name = { club: 'Friday club', name: 'Host', title: 'Home' };
async function data(r: APIResponse): Promise<Session> {
  expect(r.status(), await r.text()).toBe(200);
  return r.json();
}
async function post(a: APIRequestContext, path: string, values: object) {
  return data(await a.post(path, { data: values }));
}
test('only the holder of a room session can update that seat', async ({ request, baseURL }) => {
  const response = await request.post(root, { data: name });
  const host = await data(response);
  const endpoint = root + '/' + host.code;
  const headers = response.headers();
  const cookie = headers['set-cookie'];
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Lax/i);
  expect(cookie).toContain('Path=' + endpoint);
  expect(headers['cache-control']).toContain('no-store');
  expect(headers.vary).toContain('Cookie');
  expect(headers['x-robots-tag']).toBe('noindex');
  expect(JSON.stringify(host)).not.toContain('keys');
  const noChange = await request.get(endpoint, {
    headers: { 'x-shelf-revision': String(host.revision) },
  });
  expect(noChange.status()).toBe(204);
  expect((await noChange.body()).byteLength).toBe(0);
  const guest = await api.newContext({ baseURL });
  try {
    const offer = await (await guest.get(endpoint)).json();
    expect(offer).toEqual({
      code: host.code,
      name: name.club,
      expires: host.expires,
      readers: 1,
      open: true,
    });
    const wrong = await guest.post(endpoint, {
      data: { actor: host.actor, revision: 1, command: { type: 'match' } },
    });
    expect(wrong.status()).toBe(403);
    expect((await wrong.json()).error).toBe('forbidden');
    const joined = await post(guest, endpoint, { join: true, name: 'Guest', title: 'Home' });
    expect(joined.actor).not.toBe(host.actor);
    const duplicate = await post(guest, endpoint, { join: true, name: 'Guest', title: 'Else' });
    expect(duplicate.revision).toBe(joined.revision);
    const picked = await post(guest, endpoint, {
      actor: host.actor,
      revision: joined.revision,
      command: {
        type: 'picks',
        roster: joined.room.roster,
        edit: 0,
        wishes: [host.actor],
        first: host.actor,
        ready: true,
      },
    });
    expect(byId(picked.room, joined.actor).wishes).toEqual([host.actor]);
    const fresh = await data(await request.get(endpoint));
    expect(fresh.actor).toBe(host.actor);
    expect(fresh.room.readers.every((r) => r.first === null && !r.wishes.length)).toBeTruthy();
    const denied = await guest.post(endpoint, {
      data: { command: { type: 'match' }, revision: fresh.revision },
    });
    expect(denied.status()).toEqual(403);
  } finally {
    await guest.dispose();
  }
});

test('incomplete forms, oversized payloads and cross-site writes cannot create a room', async ({
  request,
}) => {
  const plain = await request.post(root, { data: 'not json' });
  expect(plain.status()).toBe(400);
  const huge = await request.post(root, { data: { ...name, title: '字'.repeat(1500) } });
  expect(huge.status()).toBe(400);
  for (const input of [
    {},
    [],
    { ...name, title: ' ' },
    { ...name, name: 14 },
    { ...name, club: 'A'.repeat(41) },
  ]) {
    const r = await request.post(root, { data: input });
    expect(r.status()).toBe(400);
    expect(await r.json()).toEqual({ error: 'invalid' });
    expect(r.headers()['set-cookie']).toBeUndefined();
  }
  const elsewhere = await request.post(root, {
    data: name,
    headers: { origin: 'https://example.org' },
  });
  expect(elsewhere.status()).toBe(403);
  const bad = await request.get(root + '/000000000000');
  expect(bad.status()).toBe(404);
  expect(await bad.json()).toEqual({ error: 'missing' });
});

test('a join is additive while changing a previously selected copy invalidates the old choice', async ({
  request,
  baseURL,
}) => {
  const host = await post(request, root, name);
  const path = root + '/' + host.code;
  const second = await api.newContext({ baseURL }),
    third = await api.newContext({ baseURL });
  try {
    const seat = await post(second, path, { join: true, name: 'B', title: 'B' });
    const add = await post(third, path, { join: true, name: 'C', title: 'C' });
    const command = {
      type: 'picks',
      roster: seat.room.roster,
      edit: 0,
      wishes: [host.actor],
      first: host.actor,
      ready: false,
    };
    const selected = await post(second, path, { revision: seat.revision, command });
    expect(selected.revision).toBe(add.revision + 1);
    expect(byId(selected.room, seat.actor).wishes).toEqual([host.actor]);
    const changed = await post(request, path, {
      revision: selected.revision,
      command: { type: 'book', name: name.name, title: 'City', edit: 0 },
    });
    const rejected = await second.post(path, {
      data: { revision: selected.revision, command: { ...command, edit: 1 } },
    });
    expect(rejected.status()).toBe(409);
    const after = await data(await second.get(path));
    expect(after.revision).toBe(changed.revision);
    expect(byId(after.room, seat.actor).wishes).toEqual([]);
  } finally {
    await Promise.all([second.dispose(), third.dispose()]);
  }
});

test('12 simultaneous seats keep duplicate titles separate across six independent swaps', async ({
  request,
  baseURL,
}) => {
  const host = await post(request, root, name);
  const path = root + '/' + host.code;
  const guests = await Promise.all(
    Array.from({ length: MAX_READERS - 1 }, () => api.newContext({ baseURL })),
  );
  const observers = await api.newContext({ baseURL });
  try {
    const everyone = [request, ...guests];
    const seats = [
      host,
      ...(await Promise.all(
        guests.map((q, i) =>
          post(q, path, { join: true, name: 'Reader ' + (i + 2), title: 'Home' }),
        ),
      )),
    ];
    const roster = await data(await request.get(path));
    expect(roster.room.readers.length).toBe(MAX_READERS);
    expect(roster.revision).toBe(MAX_READERS);
    expect((await (await observers.get(path)).json()).open).toBe(false);
    const extra = await observers.post(path, { data: { join: true, name: 'Late', title: 'Late' } });
    expect(extra.status()).toBe(409);
    expect((await extra.json()).error).toBe('full');
    const choices = await Promise.all(
      everyone.map((q, i) => {
        const want = seats[i ^ 1].actor;
        return post(q, path, {
          revision: roster.revision,
          command: {
            type: 'picks',
            wishes: [want],
            first: want,
            ready: true,
            roster: roster.room.roster,
            edit: 0,
          },
        });
      }),
    );
    expect(new Set(choices.map((c) => c.revision)).size).toBe(MAX_READERS);
    const final = await data(await request.get(path));
    expect(final.revision).toBe(2 * MAX_READERS);
    const match = await post(request, path, {
      revision: final.revision,
      command: { type: 'match' },
    });
    expect(match.room.loops).toHaveLength(MAX_READERS / 2);
    expect(match.room.favorites).toBe(MAX_READERS);
    for (const [i, seat] of seats.entries()) {
      const group = match.room.loops.find((g) => g.order.includes(seat.actor));
      expect(group?.order).toContain(seats[i ^ 1].actor);
    }
    const ask = await Promise.all(
      match.room.loops.map((g) =>
        post(request, path, { revision: match.revision, command: { type: 'ask', loop: g.id } }),
      ),
    );
    const latest = Math.max(...ask.map((s) => s.revision));
    await Promise.all(
      everyone.map((q, i) => {
        const loop = match.room.loops.find((g) => g.order.includes(seats[i].actor))!.id;
        return post(q, path, { revision: latest, command: { type: 'confirm', loop } });
      }),
    );
    const ready = await data(await request.get(path));
    expect(ready.room.loops.every((g) => g.phase === 'ready')).toBe(true);
    const removed = await post(guests[0], path, {
      revision: ready.revision,
      command: {
        type: 'leave',
        id: seats[1].actor,
        loop: ready.room.loops.find((g) => g.order.includes(seats[1].actor))!.id,
      },
    });
    expect(removed.room.readers.map((r) => r.id)).toEqual([seats[1].actor]);
    expect(removed.room.loops).toEqual([]);
    const kept = await data(await request.get(path));
    expect(kept.room.loops).toEqual(
      ready.room.loops.filter((g) => !g.order.includes(seats[1].actor)),
    );
  } finally {
    await Promise.all([...guests, observers].map((q) => q.dispose()));
  }
});
