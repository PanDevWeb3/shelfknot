import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoRoom, transition, byId, loopOf, activeReaders } from '../lib/room';
import { handoff } from '../lib/matching';

test('every single departure in all 4,096 four-reader checklists respects previous decisions', () => {
  let cases = 0;
  let repaired = 0;
  let kept = 0;
  for (let mask = 0; mask < 4096; mask++) {
    let table = demoRoom();
    table.readers.forEach((r, i) => {
      const others = table.readers.filter((other) => other.id !== r.id);
      r.wishes = others.filter((_, j) => !!(mask & (1 << (3 * i + j)))).map((other) => other.id);
      r.first = r.wishes[0] ?? null;
    });
    table = transition(table, table.host, { type: 'match' });
    for (const group of table.loops) {
      table = transition(table, table.host, { type: 'ask', loop: group.id });
      table = transition(table, group.order[0], { type: 'confirm', loop: group.id });
    }
    for (const { id } of table.readers) {
      const affected = loopOf(table, id);
      const next = transition(table, id, { type: 'leave', id, loop: affected?.id ?? null });
      cases++;
      assert.equal(activeReaders(next).length, 3);
      assert.equal(loopOf(next, id), undefined);
      const matched = next.loops.flatMap((g) => g.order);
      assert.equal(matched.length, new Set(matched).size);
      for (const previous of table.loops) {
        if (previous === affected) {
          assert.ok(!next.loops.some((g) => g.id === previous.id));
        } else {
          assert.deepEqual(
            next.loops.find((g) => g.id === previous.id),
            previous,
          );
          kept++;
        }
      }
      for (const group of next.loops) {
        if (group.id > table.serial) {
          repaired++;
          assert.equal(group.phase, 'draft');
          assert.deepEqual(group.confirmed, []);
          assert.deepEqual(group.received, []);
        }
        for (const readerId of group.order) {
          const reader = byId(next, readerId);
          assert.ok(reader.active);
          assert.ok(reader.wishes.includes(handoff(group.order, readerId).takeFrom));
        }
      }
    }
  }
  assert.equal(cases, 16384);
  assert.ok(repaired > 0 && kept > 0);
  console.log('Simulated departures, replacement groups and unmodified groups', {
    cases,
    repaired,
    kept,
  });
});
