import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogue, exampleRoom, fridayRoom } from '../lib/examples';
import { solve } from '../lib/matching';
import { demoRoom, stats, transition } from '../lib/room';

test('the film table gives all three readers their first choice and has no backup copy', () => {
  const source = fridayRoom();
  assert.deepEqual(
    source.readers.map((r) => [r.name, r.title, r.wishes, r.first]),
    [
      ['Mina', 'Blue Hour', ['jun'], 'jun'],
      ['Theo', 'Red Moon', ['mina'], 'mina'],
      ['Jun', 'The Orchard', ['theo'], 'theo'],
    ],
  );
  assert.equal(source.name, 'Friday Book Club');
  const plan = transition(source, source.host, { type: 'match' });
  assert.equal(stats(plan).direct, 0);
  assert.equal(plan.favorites, 3);
  assert.deepEqual(plan.loops[0].order, ['mina', 'theo', 'jun']);
  const after = transition(plan, source.host, { type: 'leave', id: 'jun', loop: plan.loops[0].id });
  assert.equal(stats(after).matched, 0);
  assert.equal(demoRoom().readers.length, 4);
  assert.deepEqual(demoRoom().readers[0].wishes, ['jun', 'eli']);
});

test('the interactive examples cover every single-pick table exactly once', () => {
  const all = catalogue();
  assert.deepEqual(
    Object.values(all).map((pool) => pool.length),
    [93, 32, 6, 125],
  );
  const keys = Object.values(all).flat();
  assert.equal(new Set(keys).size, 256);
  const profiles = new Set<string>();
  for (const key of keys) {
    const readers = exampleRoom(key).readers;
    assert.ok(readers.every((r) => r.wishes.length <= 1 && !r.wishes.includes(r.id)));
    profiles.add(JSON.stringify(readers.map((r) => r.first)));
  }
  assert.equal(profiles.size, 256);
  assert.equal(solve(exampleRoom(all.pair[0]).readers, 2).matched, 4);
  assert.equal(solve(exampleRoom(all.three[0]).readers).matched, 3);
  assert.equal(solve(exampleRoom(all.four[0]).readers).matched, 4);
  assert.equal(solve(exampleRoom(all.none[0]).readers).matched, 0);
  assert.throws(() => exampleRoom(-1));
  assert.throws(() => exampleRoom(2.5));
  assert.throws(() => exampleRoom(256));
});
