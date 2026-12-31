import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solve, handoff, type Preference } from '../lib/matching';
import { demoRoom } from '../lib/room';

test('the story has two feasible triples and prefers the one with three first picks', () => {
  const { readers } = demoRoom();
  assert.equal(solve(readers, 2).matched, 0);
  assert.deepEqual(solve(readers), {
    loops: [['mina', 'theo', 'jun']],
    matched: 3,
    firstPicks: 3,
    retained: 0,
  });
  assert.deepEqual(solve(readers.filter((r) => r.id !== 'jun')).loops, [['mina', 'theo', 'eli']]);
  assert.equal(solve(readers.filter((r) => r.id !== 'eli')).matched, 3);
  readers[0].first = 'eli';
  assert.deepEqual(solve(readers).loops, [['mina', 'theo', 'eli']]);
  assert.deepEqual(handoff(['mina', 'theo', 'eli'], 'mina'), { giveTo: 'theo', takeFrom: 'eli' });
});

test('all 256 four-reader profiles with at most one acceptable title per reader', () => {
  const ids = ['A', 'B', 'C', 'D'];
  const total = { pair: 0, tripleOnly: 0, quadOnly: 0, none: 0 };
  for (let code = 0; code < 256; code++) {
    const readers = ids.map((id, i) => {
      const first = ids[(code >> (i * 2)) & 3];
      return { id, wishes: first === id ? [] : [first], first: first === id ? null : first };
    });
    const pair = solve(readers, 2),
      general = solve(readers);
    if (pair.matched) total.pair++;
    else if (general.matched === 3) total.tripleOnly++;
    else if (general.matched === 4) total.quadOnly++;
    else total.none++;
  }
  console.log('Profiles, not people or real meetings', total);
  assert.deepEqual(total, { pair: 93, tripleOnly: 32, quadOnly: 6, none: 125 });
});

// Independent oracle: enumerate permutations of recipients, including
// fixed points for opt-outs, and reject any cycle above the length cap.
function oracle(readers: Preference[], limit: number) {
  const n = readers.length,
    moves: number[] = [];
  let best = [0, 0];
  function add(from: number, matched: number, first: number) {
    if (from === n) {
      for (let i = 0; i < n; i++) {
        let v = moves[i],
          count = 1;
        while (v !== i) {
          v = moves[v];
          if (++count > limit) return;
        }
      }
      if (matched > best[0] || (matched === best[0] && first > best[1])) best = [matched, first];
      return;
    }
    for (let to = 0; to < n; to++) {
      const giver = readers[from].id;
      if (moves.includes(to) || (to !== from && !readers[to].wishes.includes(giver))) continue;
      moves.push(to);
      add(
        from + 1,
        matched + Number(to !== from),
        first + Number(to !== from && readers[to].first === giver),
      );
      moves.pop();
    }
  }
  add(0, 0, 0);
  return best;
}
function compare(readers: Preference[], cap: number) {
  const actual = solve(readers, cap);
  assert.deepEqual([actual.matched, actual.firstPicks], oracle(readers, cap));
  const all = actual.loops.flat();
  assert.equal(new Set(all).size, all.length);
  assert.equal(actual.matched, all.length);
  for (const group of actual.loops) {
    assert.ok(group.length >= 2 && group.length <= cap);
    for (const id of group) {
      const { takeFrom } = handoff(group, id);
      assert.ok(readers.find((r) => r.id === id)!.wishes.includes(takeFrom));
    }
  }
}

test('every one of 4,096 four-person multi-select graphs agrees with an independent permutation search', () => {
  const ids = ['0', '1', '2', '3'];
  for (let mask = 0; mask < 4096; mask++) {
    const rs = ids.map((id, i) => {
      const wishes = ids
        .filter((j) => j !== id)
        .filter((_, j) => (mask & (1 << (3 * i + j))) !== 0);
      return { id, wishes, first: wishes[0] ?? null };
    });
    compare(rs, 4);
    compare(rs, 2);
  }
});

test('seeded profiles of up to eight readers with optional first picks', () => {
  let seed = 4096;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let n = 2; n <= 8; n++) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const ids = Array.from({ length: n }, (_, i) => String(i));
      const rs = ids.map((id) => {
        const wishes = ids.filter((j) => j !== id && rand() < 0.51);
        return { id, wishes, first: wishes[Math.floor(rand() * (wishes.length + 1))] ?? null };
      });
      compare(rs, 2 + (attempt % 3));
    }
  }
});

test('a complete twelve-person room is deterministic and preserves old handoffs on a tie', () => {
  const ids = Array.from({ length: 12 }, (_, i) => String(i));
  const data = ids.map((id) => ({ id, wishes: ids.filter((j) => j !== id), first: null }));
  const original = [
    ['0', '1', '2'],
    ['3', '4', '5'],
    ['6', '7', '8'],
    ['9', '10', '11'],
  ];
  const start = performance.now();
  const plan = solve(data, 4, original);
  console.log(
    'Complete graph with 12 readers took',
    (performance.now() - start).toFixed(2),
    'ms in this run',
  );
  assert.equal(plan.matched, 12);
  assert.equal(plan.retained, 12);
  assert.deepEqual(plan.loops, original);
  assert.deepEqual(solve(data, 4, original), plan);
  assert.equal(solve(data, 2).loops.length, 6);
  assert.throws(() => solve([...data, { id: '12', wishes: [], first: null }]), RangeError);
});
