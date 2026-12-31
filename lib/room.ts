import { handoff, MAX_READERS, solve, type Preference } from './matching';

export type Reader = Preference & {
  name: string;
  title: string;
  ready: boolean;
  active: boolean;
  edit: number;
  cover: number;
};
export type Loop = {
  id: number;
  order: string[];
  phase: 'draft' | 'asking' | 'ready' | 'passing' | 'paused' | 'done' | 'closed';
  confirmed: string[];
  received: string[];
};
export type Repair = {
  left: string;
  staying: string[];
  added: string[];
  affected: number[];
  lost: number;
};
export type Room = {
  name: string;
  host: string;
  readers: Reader[];
  stage: 'picks' | 'plan';
  serial: number;
  roster: number;
  loops: Loop[];
  change: Repair | null;
  direct: number;
  favorites: number;
  round: number;
};
export type Command =
  | { type: 'book'; name: string; title: string; edit: number }
  | {
      type: 'picks';
      wishes: string[];
      first: string | null;
      ready: boolean;
      roster: number;
      edit: number;
    }
  | { type: 'match' | 'reopen' }
  | { type: 'ask' | 'confirm' | 'start' | 'receive' | 'pause' | 'resume' | 'close'; loop: number }
  | { type: 'leave'; id: string; loop: number | null };

export type Failure =
  | 'invalid'
  | 'tooFew'
  | 'full'
  | 'duplicate'
  | 'locked'
  | 'notReady'
  | 'forbidden'
  | 'stale'
  | 'paused'
  | 'unavailable'
  | 'missing'
  | 'slow'
  | 'expired';
export class RuleError extends Error {
  constructor(public code: Failure) {
    super(code);
  }
}
export function requireRule(test: unknown, code: Failure = 'invalid'): asserts test {
  if (!test) throw new RuleError(code);
}
export function field(input: unknown, limit: number) {
  requireRule(typeof input === 'string');
  const value = input.normalize('NFC').trim().replace(/\s+/gu, ' ');
  requireRule(
    value.length >= 1 &&
      value.length <= limit &&
      !/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value),
  );
  return value;
}
export function makeReader(id: string, name: string, title: string, cover: number): Reader {
  return {
    id,
    name: field(name, 20),
    title: field(title, 64),
    cover,
    ready: false,
    active: true,
    edit: 0,
    wishes: [],
    first: null,
  };
}
export function makeRoom(name: string, host: Reader): Room {
  return {
    name: field(name, 40),
    host: host.id,
    readers: [host],
    stage: 'picks',
    roster: 1,
    serial: 0,
    loops: [],
    change: null,
    direct: 0,
    favorites: 0,
    round: 1,
  };
}
export function activeReaders(room: Room) {
  return room.readers.filter((r) => r.active);
}
export function byId(room: Room, id: string) {
  const reader = room.readers.find((r) => r.id === id);
  requireRule(reader);
  return reader;
}
export function loopOf(room: Room, id: string) {
  return room.loops.find((g) => g.order.includes(id));
}
export function locked(loop: Loop) {
  return ['passing', 'paused', 'done', 'closed'].includes(loop.phase);
}
export function stats(room: Room) {
  return {
    direct: room.direct,
    matched: room.loops.reduce((n, g) => n + g.order.length, 0),
    confirmed: room.loops.reduce((n, g) => n + g.confirmed.length, 0),
    received: room.loops.reduce((n, g) => n + g.received.length, 0),
    waiting: activeReaders(room).filter((r) => !loopOf(room, r.id)),
  };
}

const nameKey = (name: string) => name.normalize('NFKC').toLowerCase();
function uniqueName(room: Room, name: string, self?: string) {
  requireRule(
    !room.readers.some((r) => r.id !== self && nameKey(r.name) === nameKey(name)),
    'duplicate',
  );
}
export function addReader(source: Room, reader: Reader) {
  const room = structuredClone(source);
  requireRule(room.stage === 'picks', 'locked');
  requireRule(activeReaders(room).length < MAX_READERS && room.readers.length < 32, 'full');
  uniqueName(room, reader.name);
  requireRule(!room.readers.some((r) => r.id === reader.id));
  room.readers.push(reader);
  // Joining is additive: it cannot invalidate any choice already visible
  // on another phone. Only changing/removing a copy or reopening the
  // round advances the invalidation counter.
  return room;
}

function newLoops(room: Room, loops: string[][]): Loop[] {
  return loops.map((order) => ({
    id: ++room.serial,
    order,
    phase: 'draft',
    confirmed: [],
    received: [],
  }));
}

function computeStats(room: Room) {
  room.direct = solve(activeReaders(room), 2).matched / 2;
  room.favorites = room.loops.reduce(
    (n, g) =>
      n + g.order.filter((id) => byId(room, id).first === handoff(g.order, id).takeFrom).length,
    0,
  );
}

function removeCopy(room: Room, id: string) {
  for (const r of room.readers) {
    if (!r.wishes.includes(id)) continue;
    r.wishes = r.wishes.filter((w) => w !== id);
    if (r.first === id) r.first = null;
    r.edit++;
    if (room.stage === 'picks') r.ready = false;
  }
  room.roster++;
}

function leave(room: Room, target: Reader, expected: number | null) {
  const old = loopOf(room, target.id);
  requireRule((old?.id ?? null) === expected, 'stale');
  if (old && locked(old)) {
    // Some books might already have changed hands. Never make a
    // second promise for one of those copies, even with zero receipts.
    requireRule(old.phase === 'passing' || old.phase === 'paused', 'locked');
    old.phase = 'paused';
    return;
  }
  target.active = false;
  target.ready = false;
  removeCopy(room, target.id);
  if (room.stage === 'picks') return;
  if (old) {
    room.loops = room.loops.filter((g) => g !== old);
    const pool = activeReaders(room).filter((r) => !loopOf(room, r.id));
    const replacements = newLoops(room, solve(pool, 4, [old.order]).loops);
    const updated = replacements.flatMap((g) => g.order);
    room.change = {
      left: target.id,
      staying: updated.filter((id) => old.order.includes(id)),
      added: updated.filter((id) => !old.order.includes(id)),
      affected: replacements.map((g) => g.id),
      lost: old.order.length - 1 - updated.filter((id) => old.order.includes(id)).length,
    };
    room.loops.push(...replacements);
  }
  computeStats(room);
}

/** Shared transition function for the offline demo and the live room server.
 * actor always comes from the server-side session in a live room. */
export function transition(source: Room, actor: string, command: Command): Room {
  requireRule(command && typeof command.type === 'string');
  const room = structuredClone(source);
  const me = byId(room, actor);
  const host = actor === room.host;
  const picks = room.stage === 'picks';
  switch (command.type) {
    case 'book': {
      requireRule(picks && me.active, 'locked');
      requireRule(command.edit === me.edit, 'stale');
      const name = field(command.name, 20);
      const title = field(command.title, 64);
      uniqueName(room, name, actor);
      if (title !== me.title) removeCopy(room, actor);
      Object.assign(me, { name, title, ready: false, edit: me.edit + 1 });
      break;
    }
    case 'picks': {
      requireRule(picks && me.active, 'locked');
      requireRule(command.roster === room.roster && command.edit === me.edit, 'stale');
      const { first, wishes, ready } = command;
      requireRule(
        Array.isArray(wishes) &&
          wishes.length < MAX_READERS &&
          new Set(wishes).size === wishes.length &&
          typeof ready === 'boolean',
      );
      requireRule(wishes.every((w) => w !== actor && activeReaders(room).some((r) => r.id === w)));
      requireRule(first === null || wishes.includes(first));
      Object.assign(me, { first, wishes: [...wishes], ready, edit: me.edit + 1 });
      break;
    }
    case 'match': {
      requireRule(host, 'forbidden');
      requireRule(picks, 'locked');
      const active = activeReaders(room);
      requireRule(active.length >= 2, 'tooFew');
      requireRule(
        active.every((r) => r.ready),
        'notReady',
      );
      room.loops = newLoops(room, solve(active).loops);
      room.stage = 'plan';
      room.change = null;
      computeStats(room);
      break;
    }
    case 'reopen': {
      requireRule(host, 'forbidden');
      requireRule(!picks && !room.loops.some(locked), 'locked');
      room.loops = [];
      room.stage = 'picks';
      room.roster++;
      room.readers.forEach((r) => {
        r.ready = false;
      });
      room.change = null;
      room.direct = room.favorites = 0;
      room.round++;
      break;
    }
    case 'leave': {
      requireRule(host || actor === command.id, 'forbidden');
      const target = byId(room, command.id);
      requireRule(target.active, 'stale');
      leave(room, target, command.loop);
      break;
    }
    default: {
      requireRule('loop' in command && Number.isSafeInteger(command.loop));
      const group = room.loops.find((g) => g.id === command.loop);
      requireRule(group, 'stale');
      const participant = me.active && group.order.includes(actor);
      switch (command.type) {
        case 'ask':
          requireRule(host, 'forbidden');
          requireRule(group.phase === 'draft', 'stale');
          group.phase = 'asking';
          break;
        case 'confirm':
          requireRule(participant, 'forbidden');
          requireRule(group.phase === 'asking', 'stale');
          requireRule(me.wishes.includes(handoff(group.order, actor).takeFrom));
          if (!group.confirmed.includes(actor)) group.confirmed.push(actor);
          if (group.confirmed.length === group.order.length) group.phase = 'ready';
          break;
        case 'start':
          requireRule(host, 'forbidden');
          requireRule(group.phase === 'ready', 'notReady');
          group.phase = 'passing';
          break;
        case 'receive':
          requireRule(participant, 'forbidden');
          requireRule(group.phase === 'passing', group.phase === 'paused' ? 'paused' : 'locked');
          if (!group.received.includes(actor)) group.received.push(actor);
          if (group.received.length === group.order.length) group.phase = 'done';
          break;
        case 'pause':
          requireRule(host || participant, 'forbidden');
          requireRule(group.phase === 'passing', 'locked');
          group.phase = 'paused';
          break;
        case 'resume':
        case 'close':
          requireRule(host, 'forbidden');
          requireRule(group.phase === 'paused', 'locked');
          group.phase = command.type === 'resume' ? 'passing' : 'closed';
          break;
        default:
          throw new RuleError('invalid');
      }
    }
  }
  return room;
}

export function viewFor(room: Room, actor: string): Room {
  const me = byId(room, actor);
  // Revoked seats keep just enough information to show the outcome of
  // their withdrawal. They cannot follow future readers or handoffs.
  if (!me.active && actor !== room.host) {
    const departed = { ...me, first: null, wishes: [], ready: false };
    return { ...makeRoom(room.name, departed), host: '' };
  }
  return {
    ...room,
    readers: room.readers.map((r) =>
      actor === r.id ? r : { ...r, wishes: [], first: null, edit: 0 },
    ),
  };
}

export function demoRoom(): Room {
  const demo = [
    { id: 'mina', name: 'Mina', title: 'Blue Hour', wishes: ['jun', 'eli'] },
    { id: 'theo', name: 'Theo', title: 'Red Moon', wishes: ['mina'] },
    { id: 'jun', name: 'Jun', title: 'The Orchard', wishes: ['theo'] },
    { id: 'eli', name: 'Eli', title: 'Paper Birds', wishes: ['theo'] },
  ].map((d, i) => ({
    ...makeReader(d.id, d.name, d.title, i),
    wishes: d.wishes,
    first: d.wishes[0],
    ready: true,
  }));
  return { ...makeRoom('Sunday Book Club', demo[0]), readers: demo, roster: 4 };
}
