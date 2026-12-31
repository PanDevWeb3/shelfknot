import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addReader,
  makeRoom,
  makeReader,
  transition,
  byId,
  viewFor,
  stats,
  demoRoom,
  type Room,
} from '../lib/room';

const plan = () => transition(demoRoom(), 'mina', { type: 'match' });
const ask = (r: Room, loop = 1) => transition(r, r.host, { type: 'ask', loop });
const yes = (r: Room, id: string, loop = 1) => transition(r, id, { type: 'confirm', loop });
const leave = (r: Room, id = 'jun', loop = 1) => transition(r, r.host, { type: 'leave', id, loop });

test('a repaired proposal is fresh and requires consent even from returning participants', () => {
  const old = yes(yes(ask(plan()), 'mina'), 'theo');
  const next = leave(old);
  assert.deepEqual(next.loops, [
    { order: ['mina', 'theo', 'eli'], id: 2, phase: 'draft', confirmed: [], received: [] },
  ]);
  assert.deepEqual(next.change, {
    left: 'jun',
    staying: ['mina', 'theo'],
    added: ['eli'],
    affected: [2],
    lost: 0,
  });
  assert.throws(() => yes(next, 'mina', 1), /stale/);
  assert.throws(() => yes(next, 'eli', 2), /stale/);
  assert.throws(() => yes(ask(next, 2), 'jun', 2), /forbidden/);
  assert.equal(stats(old).confirmed, 2);
  assert.equal(stats(next).confirmed, 0);
  assert.equal(next.favorites, 2);
});

test('a reader who did not choose Paper Birds is never silently given it', () => {
  const draft = demoRoom();
  byId(draft, 'mina').wishes = ['jun'];
  const after = leave(transition(draft, 'mina', { type: 'match' }));
  assert.deepEqual(after.loops, []);
  assert.equal(stats(after).waiting.length, 3);
  assert.equal(stats(after).received, 0);
  const reopened = transition(after, 'mina', { type: 'reopen' });
  assert.equal(reopened.stage, 'picks');
  assert.ok(reopened.readers.every((r) => !r.ready));
});

test('old offers cannot survive reopening or a new match', () => {
  let r = transition(ask(plan()), 'mina', { type: 'reopen' });
  r.readers.forEach((p) => (p.ready = true));
  r = ask(transition(r, 'mina', { type: 'match' }), 2);
  assert.throws(() => yes(r, 'mina', 1), /stale/);
});

test('only the damaged group and waitlist are rematched', () => {
  const room = demoRoom();
  room.readers.push(
    { ...makeReader('x', 'X', 'Blue Hour', 4), ready: true, wishes: ['y'], first: 'y' },
    { ...makeReader('y', 'Y', 'Blue Hour', 5), ready: true, wishes: ['x'], first: 'x' },
  );
  const original = yes(yes(ask(transition(room, 'mina', { type: 'match' }), 2), 'x', 2), 'y', 2);
  const next = leave(original);
  assert.deepEqual(
    next.loops.find((g) => g.id === 2),
    original.loops[1],
  );
  assert.equal(stats(next).confirmed, 2);
  assert.equal(next.direct, 1);
  assert.equal(stats(next).matched, 5);
  assert.equal(new Set(next.loops.flatMap((g) => g.order)).size, 5);
});

test('consent is distinct from receipt and the host cannot sign on somebody else’s behalf', () => {
  const open = ask(plan());
  const one = yes(yes(open, 'mina'), 'mina');
  assert.equal(stats(one).confirmed, 1);
  assert.throws(() => transition(one, 'mina', { type: 'start', loop: 1 }), /notReady/);
  assert.throws(() => transition(one, 'theo', { type: 'receive', loop: 1 }), /locked/);
  assert.throws(() => transition(one, 'eli', { type: 'leave', id: 'jun', loop: 1 }), /forbidden/);
  assert.throws(() => yes(one, 'eli'), /forbidden/);
  const ready = yes(yes(one, 'theo'), 'jun');
  assert.equal(ready.loops[0].phase, 'ready');
  assert.equal(stats(ready).received, 0);
  assert.throws(() => transition(ready, 'theo', { type: 'start', loop: 1 }), /forbidden/);
  const passing = transition(ready, 'mina', { type: 'start', loop: 1 });
  assert.equal(leave(passing).loops[0].phase, 'paused');
  assert.throws(() => transition(passing, 'mina', { type: 'reopen' }), /locked/);
  const oneBook = transition(passing, 'mina', { type: 'receive', loop: 1 });
  const paused = leave(oneBook);
  assert.equal(paused.loops[0].phase, 'paused');
  assert.deepEqual(paused.loops[0].received, ['mina']);
  assert.deepEqual(paused.loops[0].order, ['mina', 'theo', 'jun']);
  assert.throws(() => transition(paused, 'jun', { type: 'receive', loop: 1 }), /paused/);
  assert.throws(() => transition(paused, 'theo', { type: 'resume', loop: 1 }), /forbidden/);
  const closed = transition(paused, 'mina', { type: 'close', loop: 1 });
  assert.equal(stats(closed).received, 1);
  let complete = transition(paused, 'mina', { type: 'resume', loop: 1 });
  for (const actor of ['jun', 'theo'])
    complete = transition(complete, actor, { type: 'receive', loop: 1 });
  assert.equal(complete.loops[0].phase, 'done');
  assert.equal(stats(complete).received, 3);
  assert.throws(() => leave(complete), /locked/);
});

test('the server never exposes others’ wishlists, even to the host', () => {
  const source = demoRoom();
  const mine = viewFor(source, 'mina');
  assert.deepEqual(mine.readers[0].wishes, ['jun', 'eli']);
  assert.ok(mine.readers.slice(1).every((r) => !r.wishes.length && r.first === null));
  assert.throws(() => viewFor(source, 'unknown'));
  assert.ok(source.readers.every((r) => r.wishes.length));
});

test('a copy change invalidates previous picks, and duplicate titles remain distinct', () => {
  let r = demoRoom();
  r = transition(r, 'jun', { type: 'book', name: 'Jun', title: 'Blue Hour', edit: 0 });
  assert.deepEqual(byId(r, 'mina').wishes, ['eli']);
  assert.equal(byId(r, 'mina').first, null);
  assert.equal(byId(r, 'mina').ready, false);
  assert.deepEqual(byId(r, 'theo').wishes, ['mina']);
  assert.throws(() => transition(r, 'mina', { type: 'match' }), /notReady/);
  assert.throws(
    () =>
      transition(r, 'mina', {
        type: 'picks',
        wishes: ['jun'],
        ready: true,
        first: 'jun',
        roster: 4,
        edit: 0,
      }),
    /stale/,
  );
});

test('validates roster, names, roles, self trades and inputs', () => {
  const r = demoRoom();
  const payload = { type: 'picks' as const, first: null, ready: true, roster: 4, edit: 0 };
  for (const wishes of [['mina'], ['fake'], ['eli', 'eli']]) {
    assert.throws(() => transition(r, 'mina', { ...payload, wishes }), /invalid/);
  }
  assert.throws(() => transition(r, 'mina', { ...payload, wishes: [], first: 'jun' }), /invalid/);
  assert.throws(() => transition(r, 'theo', { type: 'match' }), /forbidden/);
  assert.throws(() => addReader(r, makeReader('0', ' MINA ', 'A', 4)), /duplicate/);
  assert.throws(() => addReader(plan(), makeReader('0', 'Nova', 'A', 4)), /locked/);
  assert.throws(() => makeReader('0', ' ', 'A', 4), /invalid/);
  assert.throws(() => makeReader('0', 'xx', 'x'.repeat(65), 4), /invalid/);
  let full = makeRoom('Club', makeReader('0', 'zero', 'A', 0));
  for (let i = 1; i < 12; i++) full = addReader(full, makeReader(String(i), String(i), 'A', i));
  assert.throws(() => addReader(full, makeReader('12', 'full', 'A', 1)), /full/);
});
test('a new arrival cannot silently clear an in-flight choice for an existing book', () => {
  const original = demoRoom();
  const joined = addReader(original, makeReader('fifth', 'Rae', 'Field Notes', 4));
  const choice = {
    type: 'picks' as const,
    wishes: ['mina'],
    first: 'mina',
    roster: original.roster,
    edit: 0,
    ready: false,
  };
  const saved = transition(joined, 'theo', choice);
  assert.deepEqual(byId(saved, 'theo').wishes, ['mina']);
  const changed = transition(joined, 'mina', {
    type: 'book',
    name: 'Mina',
    title: 'The Wild',
    edit: 0,
  });
  assert.throws(() => transition(changed, 'theo', choice), /stale/);
});
test('a former guest cannot follow the remaining group, while a host who sits out can still coordinate', () => {
  const after = leave(plan());
  const former = viewFor(after, 'jun');
  assert.deepEqual(
    former.readers.map((r) => r.id),
    ['jun'],
  );
  assert.equal(byId(former, 'jun').active, false);
  assert.equal(former.loops.length, 0);
  assert.equal(former.host, '');
  assert.equal(former.change, null);
  const hosting = transition(after, 'mina', { type: 'leave', id: 'mina', loop: 2 });
  const summary = viewFor(hosting, 'mina');
  assert.equal(summary.host, 'mina');
  assert.equal(summary.readers.length, 4);
  assert.equal(byId(summary, 'mina').active, false);
  assert.equal(transition(hosting, 'mina', { type: 'reopen' }).stage, 'picks');
});
