import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Entry, RoomStore } from '../server/store';
import { create, read, update, makeKey } from '../server/rooms';
import { MAX_READERS } from '../lib/matching';
import { byId } from '../lib/room';
import { ROOM_TTL, normalizedCode, printedCode } from '../lib/protocol';

// Every caller sees its own snapshot. Launching a batch with Promise.all
// forces real compare-and-swap conflicts, without a database or a timer.
function storage() {
  let current: Entry | null = null;
  let clock = Date.now();
  let collisions = 0;
  const store: RoomStore = {
    async create(entry) {
      if (current) return false;
      current = structuredClone(entry);
      return true;
    },
    async read(code) {
      return current && code === current.code && current.expires > clock
        ? structuredClone(current)
        : null;
    },
    async replace(next, expected) {
      if (
        !current ||
        current.code !== next.code ||
        expected !== current.revision ||
        current.expires <= clock
      ) {
        collisions++;
        return false;
      }
      current = structuredClone(next);
      return true;
    },
  };
  return {
    store,
    collisions: () => collisions,
    expire: () => {
      clock += ROOM_TTL * 1000 + 1000;
    },
  };
}

const details = { name: 'Nina', title: 'Glass', club: 'Saturday' };

test('all 12 sessions can edit from one revision without losing a reader or a choice', async () => {
  const { store, collisions } = storage();
  const keys = Array.from({ length: MAX_READERS }, () => makeKey());
  const host = await create(store, details, keys[0]);
  const { code } = host;
  const others = await Promise.all(
    keys
      .slice(1)
      .map((key, i) => update(store, code, key, { join: true, name: 'R' + i, title: 'Book ' + i })),
  );
  const readers = [host, ...others].map((data) => data.actor);
  assert.equal(new Set(readers).size, MAX_READERS);
  assert.ok(collisions() > 0);
  await assert.rejects(
    update(store, code, makeKey(), { join: true, name: 'Spare', title: 'Book' }),
    /full/,
  );
  const sameRevision = MAX_READERS;
  await Promise.all(
    keys.map((key, i) => {
      const want = readers[(i + 1) % MAX_READERS];
      return update(store, code, key, {
        revision: sameRevision,
        command: {
          type: 'picks',
          wishes: [want],
          first: want,
          roster: host.room.roster,
          edit: 0,
          ready: true,
        },
      });
    }),
  );
  for (const [i, key] of keys.entries()) {
    const s = await read(store, code, key);
    assert.ok('room' in s);
    assert.equal(s.revision, 2 * MAX_READERS);
    assert.equal(s.room.readers.length, MAX_READERS);
    assert.ok(s.room.readers.every((r) => r.ready));
    assert.deepEqual(byId(s.room, s.actor).wishes, [readers[(i + 1) % MAX_READERS]]);
    assert.ok(
      s.room.readers.every((r) => r.id === s.actor || (!r.wishes.length && r.first === null)),
    );
  }
  await assert.rejects(
    update(store, code, keys[0], { revision: sameRevision, command: { type: 'match' } }),
    /stale/,
  );
});

test('a pick in flight survives a join, but stays invalid if a copy changes', async () => {
  const { store } = storage();
  const [a, b, c] = [makeKey(), makeKey(), makeKey()];
  const host = await create(store, details, a);
  const { code } = host;
  const second = await update(store, code, b, { join: true, name: 'B', title: 'B' });
  const edits = {
    revision: second.revision,
    command: {
      type: 'picks',
      wishes: [host.actor],
      first: host.actor,
      roster: second.room.roster,
      edit: 0,
      ready: false,
    },
  };
  const [, chosen] = await Promise.all([
    update(store, code, c, { join: true, name: 'C', title: 'C' }),
    update(store, code, b, edits),
  ]);
  assert.deepEqual(byId(chosen.room, second.actor).wishes, [host.actor]);
  const change = await update(store, code, a, {
    revision: chosen.revision,
    command: { type: 'book', edit: 0, title: 'New', name: 'Nina' },
  });
  assert.equal(change.room.roster, second.room.roster + 1);
  await assert.rejects(
    update(store, code, b, { revision: chosen.revision, command: { ...edits.command, edit: 1 } }),
    /stale/,
  );
  const actual = await read(store, code, b);
  assert.ok('room' in actual);
  assert.deepEqual(byId(actual.room, second.actor).wishes, []);
});

test('a code is an invitation, a session grants one seat and all access expires', async () => {
  const { store, expire } = storage();
  const key = makeKey(),
    stranger = makeKey();
  const { code, actor, expires } = await create(store, details, key);
  assert.equal(normalizedCode(printedCode(code).toLowerCase()), code);
  assert.equal(normalizedCode('https://example.org/room/' + code + '?lang=zh'), code);
  assert.equal(normalizedCode('000000000000'), '');
  assert.deepEqual(await read(store, code, stranger), {
    name: 'Saturday',
    open: true,
    readers: 1,
    code,
    expires,
  });
  const repeat = await update(store, code, key, {
    join: true,
    name: 'Different',
    title: 'Unknown',
  });
  assert.equal(repeat.actor, actor);
  assert.equal(repeat.revision, 1);
  assert.equal(repeat.room.readers.length, 1);
  await assert.rejects(
    update(store, code, stranger, { actor, revision: 1, command: { type: 'match' } }),
    /forbidden/,
  );
  const saved = await store.read(code);
  assert.ok(saved);
  assert.ok(!JSON.stringify(saved).includes(key));
  assert.ok(!JSON.stringify(repeat).includes('keys'));
  expire();
  await assert.rejects(read(store, code, key), /missing/);
  await assert.rejects(
    update(store, code, key, { revision: 1, command: { type: 'match' } }),
    /missing/,
  );
});
