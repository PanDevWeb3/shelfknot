import type { Room } from '../lib/room';
import type { Pool } from 'pg';
import type { DatabaseSync } from 'node:sqlite';

export type Snapshot = {
  room: Room;
  keys: Record<string, string>;
};
export type Entry = {
  code: string;
  revision: number;
  expires: number;
  snapshot: Snapshot;
};
export interface RoomStore {
  create(entry: Entry): Promise<boolean>;
  read(code: string): Promise<Entry | null>;
  replace(entry: Entry, expected: number): Promise<boolean>;
}

function postgres(pool: Pool): RoomStore {
  return {
    async create({ code, revision, snapshot, expires }) {
      // Expiry is checked on every read and write. Opportunistically
      // reclaim storage without a scheduler or background process.
      await pool.query('delete from public.swap_rooms where expires_at <= now()');
      const result = await pool.query(
        'insert into public.swap_rooms(code, revision, snapshot, expires_at) values ($1, $2, $3, $4) on conflict do nothing',
        [code, revision, snapshot, new Date(expires)],
      );
      return result.rowCount === 1;
    },
    async read(code) {
      const result = await pool.query(
        'select revision, snapshot, expires_at from public.swap_rooms where code=$1 and expires_at > now()',
        [code],
      );
      const row = result.rows[0];
      return !row
        ? null
        : {
            code,
            revision: row.revision,
            snapshot: row.snapshot,
            expires: row.expires_at.getTime(),
          };
    },
    async replace(entry, expected) {
      const result = await pool.query(
        'update public.swap_rooms set revision=$1, snapshot=$2 where code=$3 and revision=$4 and expires_at > now()',
        [entry.revision, entry.snapshot, entry.code, expected],
      );
      return result.rowCount === 1;
    },
  };
}

// Standalone local development only. Production must use the Amplify branch
// database, never a disposable filesystem or an in-memory replica.
function sqlite(db: DatabaseSync): RoomStore {
  db.exec(
    'pragma busy_timeout=2000; create table if not exists rooms(code text primary key, revision integer, snapshot text, expires integer)',
  );
  return {
    async create(entry) {
      db.prepare('delete from rooms where expires <= ?').run(Date.now());
      return (
        db
          .prepare('insert or ignore into rooms values (?, ?, ?, ?)')
          .run(entry.code, entry.revision, JSON.stringify(entry.snapshot), entry.expires)
          .changes === 1
      );
    },
    async read(code) {
      const row = db
        .prepare('select revision,snapshot,expires from rooms where code=? and expires>?')
        .get(code, Date.now());
      return !row
        ? null
        : {
            code,
            revision: Number(row.revision),
            snapshot: JSON.parse(String(row.snapshot)),
            expires: Number(row.expires),
          };
    },
    async replace(entry, expected) {
      return (
        db
          .prepare(
            'update rooms set revision=?,snapshot=? where code=? and revision=? and expires>?',
          )
          .run(entry.revision, JSON.stringify(entry.snapshot), entry.code, expected, Date.now())
          .changes === 1
      );
    },
  };
}

async function connect(): Promise<RoomStore> {
  if (process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_BACKEND_URL) {
    const { createDatabaseConnector } = await import('@aws-amplifygen3/db-js');
    const { Pool } = await import('pg');
    const connection = createDatabaseConnector();
    const pool = new Pool({
      ...(await connection.pgConfig()),
      max: 3,
      idleTimeoutMillis: 20000,
      statement_timeout: 5000,
    });
    pool.on('error', () => console.warn('ShelfKnot database connection dropped.'));
    return postgres(pool);
  }
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    const { mkdirSync } = await import('node:fs');
    const { DatabaseSync } = await import('node:sqlite');
    mkdirSync('.local', { recursive: true, mode: 0o700 });
    return sqlite(new DatabaseSync('.local/shelfknot.sqlite'));
  }
  throw new Error('Missing Amplify backend');
}

const state = globalThis as typeof globalThis & { shelfStore?: Promise<RoomStore> };
export function getStore() {
  return (state.shelfStore ??= connect().catch((err) => {
    delete state.shelfStore;
    throw err;
  }));
}
