// Starts the CampusBite app.
//   PORT     port to listen on (default 4000; hosting services set this)
//   HOST     0.0.0.0 lets other devices reach it. Default: this computer only,
//            or 0.0.0.0 when a hosting service has set PORT.
//   DB_FILE  where the database file lives
//   TURSO_DATABASE_URL, TURSO_AUTH_TOKEN  an online Turso database instead
//   TZ_OFFSET_MIN  the canteen's time zone in minutes ahead of UTC (330 = India)
//   CANTEEN_CODE  the code a canteen owner needs to make an account
//                 (default in server/seed.js; set your own before going online)
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';
import { createServer } from './app.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4000;
const host = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');

// TURSO_DATABASE_URL (with TURSO_AUTH_TOKEN) uses an online Turso database instead of the file.
const db = await openDatabase(process.env.TURSO_DATABASE_URL || process.env.DB_FILE || join(root, 'data', 'app.db'));
createServer(db, { dist: join(root, 'web', 'dist'), canteenCode: process.env.CANTEEN_CODE }).listen(port, host, () => {
  console.log(`CampusBite app: http://localhost:${port}`);
});
