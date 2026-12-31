import { createHash, randomBytes } from 'node:crypto';
import {
  addReader,
  activeReaders,
  makeReader,
  makeRoom,
  requireRule,
  RuleError,
  transition,
  viewFor,
  type Command,
} from '../lib/room';
import { ALPHABET, ROOM_TTL, type Invitation, type Session } from '../lib/protocol';
import { MAX_READERS } from '../lib/matching';
import type { Entry, RoomStore } from './store';

export type Input = Record<string, unknown>;
const hash = (key: string) => createHash('sha256').update(key).digest('hex');

export function makeKey() {
  return randomBytes(32).toString('base64url');
}
function makeId() {
  return randomBytes(10).toString('hex');
}
function makeCode() {
  return Array.from(randomBytes(12), (n) => ALPHABET[n & 31]).join('');
}

function actorFor(entry: Entry, key: string) {
  return key && entry.snapshot.keys[hash(key)];
}
function present({ code, revision, expires, snapshot }: Entry, actor: string): Session {
  return { code, revision, expires, actor, room: viewFor(snapshot.room, actor) };
}

export async function create(store: RoomStore, data: Input, key: string) {
  const actor = makeId();
  const host = makeReader(actor, data.name as string, data.title as string, 0);
  const room = makeRoom(data.club as string, host);
  const snapshot = { room, keys: { [hash(key)]: actor } };
  for (let retry = 0; retry < 3; retry++) {
    const entry = {
      code: makeCode(),
      revision: 1,
      expires: Date.now() + ROOM_TTL * 1000,
      snapshot,
    };
    if (await store.create(entry)) return present(entry, actor);
  }
  throw new RuleError('unavailable');
}

export async function read(
  store: RoomStore,
  code: string,
  key: string,
): Promise<Session | Invitation> {
  const entry = await store.read(code);
  requireRule(entry, 'missing');
  const actor = actorFor(entry, key);
  if (actor) return present(entry, actor);
  const room = entry.snapshot.room;
  const readers = activeReaders(room).length;
  return {
    code,
    expires: entry.expires,
    name: room.name,
    readers,
    open: room.stage === 'picks' && readers < MAX_READERS && room.readers.length < 32,
  };
}

// The atomic revision predicate prevents lost updates across multiple
// instances. Independent edits can be replayed, while the loop ID and edit
// counters reject actions that no longer describe the offer on screen.
export async function update(store: RoomStore, code: string, key: string, data: Input) {
  const command = data.command as Command;
  const joining = data.join === true;
  requireRule(
    joining ||
      (command !== null &&
        typeof command === 'object' &&
        typeof command.type === 'string' &&
        Number.isSafeInteger(data.revision)),
  );
  // When every phone posts against the same revision, the last writer may
  // need MAX_READERS attempts. Reserve a second wave for overlapping edits.
  for (let retry = 0; retry < 2 * MAX_READERS; retry++) {
    const entry = await store.read(code);
    requireRule(entry, 'missing');
    let actor = actorFor(entry, key);
    const { room, keys } = entry.snapshot;
    if (joining) {
      if (actor) return present(entry, actor);
      actor = makeId();
      const reader = makeReader(
        actor,
        data.name as string,
        data.title as string,
        room.readers.length,
      );
      entry.snapshot.room = addReader(room, reader);
      keys[hash(key)] = actor;
    } else {
      requireRule(actor, 'forbidden');
      // A reply to the same offer must not prevent a different reader from
      // declining it. A replaced loop always gets a new ID, so old clients
      // cannot accidentally consent to, or withdraw from, its replacement.
      if (
        ['match', 'reopen', 'resume', 'close'].includes(command.type) ||
        (command.type === 'leave' && command.loop === null)
      ) {
        requireRule(data.revision === entry.revision, 'stale');
      }
      entry.snapshot.room = transition(room, actor, command);
    }
    const previous = entry.revision++;
    if (await store.replace(entry, previous)) return present(entry, actor);
  }
  throw new RuleError('stale');
}
