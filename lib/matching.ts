/**
 * One reader contributes one physical copy. IDs name the person AND their
 * copy for the duration of the round. An edge a -> b means b wants a's book.
 * A cycle is stored in the order in which the books travel.
 */
export type Preference = { id: string; wishes: string[]; first: string | null };
export type Solution = {
  loops: string[][];
  matched: number;
  firstPicks: number;
  retained: number;
};

export const MAX_READERS = 12;
export const MAX_LOOP = 4;
type Cycle = { order: number[]; mask: number; first: number; kept: number };
type Plan = { path: Cycle[]; count: number; first: number; kept: number };
const EMPTY: Plan = { path: [], count: 0, first: 0, kept: 0 };

function better(a: Plan, b: Plan): boolean {
  // At equal coverage satisfy more first picks, then keep more handoffs.
  // Prefer smaller independent swaps on remaining ties. Enumeration in
  // roster order makes the last tie stable across devices and languages.
  return a.count !== b.count
    ? a.count > b.count
    : a.first !== b.first
      ? a.first > b.first
      : a.kept !== b.kept
        ? a.kept > b.kept
        : a.path.length > b.path.length;
}

export function solve(
  readers: readonly Preference[],
  maxLength = MAX_LOOP,
  previous: string[][] = [],
): Solution {
  const n = readers.length;
  if (
    n > MAX_READERS ||
    new Set(readers.map((r) => r.id)).size !== n ||
    !Number.isInteger(maxLength) ||
    maxLength < 2 ||
    maxLength > MAX_LOOP
  ) {
    throw new RangeError('Invalid roster or loop limit');
  }
  const retained = new Map<string, string>();
  for (const loop of previous) {
    loop.forEach((from, i) => retained.set(from, loop[(i + 1) % loop.length]));
  }
  const edges = readers.map((a) => readers.map((b) => a !== b && b.wishes.includes(a.id)));
  const score = (a: number, b: number) => Number(readers[b].first === readers[a].id);
  const keep = (a: number, b: number) => Number(retained.get(readers[a].id) === readers[b].id);
  const candidates: Cycle[][] = Array.from({ length: n }, () => []);
  // Enumerate simple directed cycles with minimum vertex at index 0.
  // For the same set of readers only the highest scoring order can matter.
  for (let start = 0; start < n; start++) {
    const bestByMask = new Map<number, Cycle>();
    const order = [start];
    function visit(tail: number, mask: number, first: number, kept: number) {
      if (order.length > 1 && edges[tail][start]) {
        const f = first + score(tail, start);
        const k = kept + keep(tail, start);
        const old = bestByMask.get(mask);
        if (!old || f > old.first || (f === old.first && k > old.kept)) {
          bestByMask.set(mask, { order: [...order], mask, first: f, kept: k });
        }
      }
      if (order.length === maxLength) return;
      for (let next = start + 1; next < n; next++) {
        if (mask & (1 << next) || !edges[tail][next]) continue;
        order.push(next);
        visit(next, mask | (1 << next), first + score(tail, next), kept + keep(tail, next));
        order.pop();
      }
    }
    visit(start, 1 << start, 0, 0);
    candidates[start] = [...bestByMask.values()];
  }
  // Every optimal solution either uses the lowest remaining vertex in
  // exactly one of its cycles or leaves that reader unmatched.
  const memo: (Plan | undefined)[] = new Array(1 << n);
  memo[0] = EMPTY;
  function dp(mask: number): Plan {
    if (memo[mask]) return memo[mask]!;
    const bit = mask & -mask;
    const start = 31 - Math.clz32(bit);
    let best: Plan | undefined;
    for (const c of candidates[start]) {
      if ((c.mask & mask) !== c.mask) continue;
      const rest = dp(mask ^ c.mask);
      const alternative = {
        count: c.order.length + rest.count,
        first: c.first + rest.first,
        kept: c.kept + rest.kept,
        path: [c, ...rest.path],
      };
      if (!best || better(alternative, best)) best = alternative;
    }
    const skip = dp(mask ^ bit);
    const answer = !best || better(skip, best) ? skip : best;
    memo[mask] = answer;
    return answer;
  }
  const best = dp((1 << n) - 1);
  return {
    loops: best.path.map((c) => c.order.map((i) => readers[i].id)),
    matched: best.count,
    firstPicks: best.first,
    retained: best.kept,
  };
}

export function handoff(order: string[], id: string) {
  const index = order.indexOf(id);
  if (index < 0 || order.length < 2) throw new RangeError('Reader is outside this loop');
  return {
    giveTo: order[(index + 1) % order.length],
    takeFrom: order[(index + order.length - 1) % order.length],
  };
}
