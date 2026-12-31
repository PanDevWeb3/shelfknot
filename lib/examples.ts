import { solve } from './matching';
import { demoRoom, type Room } from './room';

export type Outcome = 'pair' | 'three' | 'four' | 'none';
export type Catalogue = Record<Outcome, number[]>;

export const FRIDAY_CLUB = 'Friday Book Club';

// The short film stops at the three original readers. Each person
// brings one copy and accepts only their first choice.
export function fridayRoom(): Room {
  const room = demoRoom();
  const readers = room.readers.filter((reader) => reader.id !== 'eli');
  for (const reader of readers) reader.wishes = reader.first ? [reader.first] : [];
  return { ...room, name: FRIDAY_CLUB, readers, roster: readers.length };
}

// The two bits for each reader name the owner of one acceptable copy.
// Picking one's own index encodes "nothing" and never creates a self edge.
export function exampleRoom(key: number): Room {
  if (!Number.isInteger(key) || key < 0 || key >= 256) throw new RangeError('Invalid example');
  const room = demoRoom();
  room.readers.forEach((reader, index) => {
    const owner = (key >> (2 * index)) & 3;
    const pick = owner === index ? null : room.readers[owner].id;
    reader.first = pick;
    reader.wishes = pick ? [pick] : [];
  });
  return room;
}

export function classify(room: Room): Outcome {
  if (solve(room.readers, 2).matched) return 'pair';
  const count = solve(room.readers).matched;
  return count === 3 ? 'three' : count === 4 ? 'four' : 'none';
}

export function catalogue(): Catalogue {
  const groups: Catalogue = { pair: [], three: [], four: [], none: [] };
  for (let key = 0; key < 256; key++) groups[classify(exampleRoom(key))].push(key);
  // Start each section with a different useful arrangement. All entries
  // still come from the full enumeration, in cyclic order.
  const initial: Record<Outcome, number> = { pair: 177, three: 82, four: 147, none: 144 };
  for (const kind of Object.keys(groups) as Outcome[]) {
    const group = groups[kind];
    const i = group.indexOf(initial[kind]);
    if (i > 0) groups[kind] = [...group.slice(i), ...group.slice(0, i)];
  }
  return groups;
}
