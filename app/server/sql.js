// One way to talk to the database, wherever it lives.
//   On this computer: a SQLite file (or :memory: in the tests), through node:sqlite.
//   Online (Vercel):  a Turso database, through @libsql/client.
// Both give the same small set of calls, and every call returns a promise:
//   db.prepare(sql).get(...args)   first row, or undefined
//   db.prepare(sql).all(...args)   every row
//   db.prepare(sql).run(...args)   { changes, lastInsertRowid }
//   db.exec(sql)                   run several statements
//   db.transaction(async (db) => { ... })   all saved, or none
import { DatabaseSync } from 'node:sqlite';

// Turso does not take undefined or true/false as values.
const value = (v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v);

// Write transactions wait their turn, one at a time.
function oneAtATime() {
  let last = Promise.resolve();
  return (work) => {
    const next = last.then(work, work);
    last = next.catch(() => {});
    return next;
  };
}

// A Turso address (libsql://...), or file:... to use the Turso client on a local file.
export function isRemote(target) {
  return /^(libsql|https?|wss?):\/\/|^file:/.test(String(target));
}

function localDatabase(file) {
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA foreign_keys = ON');
  const queue = oneAtATime();
  const db = {
    prepare(sql) {
      const statement = raw.prepare(sql);
      return {
        get: async (...args) => statement.get(...args.map(value)),
        all: async (...args) => statement.all(...args.map(value)),
        run: async (...args) => {
          const r = statement.run(...args.map(value));
          return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
        },
      };
    },
    exec: async (sql) => { raw.exec(sql); },
    // One connection, and node:sqlite answers at once, so nothing else runs
    // in between the statements of a transaction.
    transaction: (work) => queue(async () => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        const result = await work(db);
        raw.exec('COMMIT');
        return result;
      } catch (err) {
        raw.exec('ROLLBACK');
        throw err;
      }
    }),
    close: () => raw.close(),
  };
  return db;
}

async function remoteDatabase(url, authToken) {
  // Online: the plain-JavaScript client (no built-in binary), which suits Vercel.
  const { createClient } = url.startsWith('file:') ? await import('@libsql/client') : await import('@libsql/client/web');
  const client = createClient({ url, authToken });
  const rows = (rs) => rs.rows.map((row) => Object.fromEntries(rs.columns.map((c, i) => [c, row[i]])));
  const on = (runner) => ({
    prepare(sql) {
      const go = (args) => runner.execute({ sql, args: args.map(value) });
      return {
        get: async (...args) => rows(await go(args))[0],
        all: async (...args) => rows(await go(args)),
        run: async (...args) => {
          const r = await go(args);
          return { changes: r.rowsAffected, lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
        },
      };
    },
    exec: (sql) => runner.executeMultiple(sql),
  });
  const queue = oneAtATime();
  const db = {
    ...on(client),
    transaction: (work) => queue(async () => {
      const tx = await client.transaction('write');
      try {
        const result = await work(on(tx));
        await tx.commit();
        return result;
      } catch (err) {
        if (!tx.closed) await tx.rollback().catch(() => {});
        throw err;
      } finally {
        tx.close();
      }
    }),
    close: () => client.close(),
  };
  return db;
}

export async function connect(target, authToken) {
  return isRemote(target) ? remoteDatabase(target, authToken) : localDatabase(target);
}
