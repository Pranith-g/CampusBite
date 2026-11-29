// Vercel runs this for every /api/... request. The built screens in web/dist
// are served by Vercel itself. Settings (Vercel → Project → Environment Variables):
//   TURSO_DATABASE_URL, TURSO_AUTH_TOKEN   the online database (required)
//   CANTEEN_CODE    the code a canteen owner needs to sign up (without it, owner sign-up is closed)
//   OWNER_PASSWORD  optional: creates the demo owner account "canteen" with this password
//   TZ_OFFSET_MIN   the canteen's time zone in minutes ahead of UTC (330 for India)
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/db.js';
import { createHandler } from '../server/app.js';

let ready = null;

function start() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) return Promise.reject(new Error('TURSO_DATABASE_URL is not set.'));
  return openDatabase(url, process.env.TURSO_AUTH_TOKEN).then((db) =>
    // The default canteen code is in the public code, so it is never used online.
    createHandler(db, { canteenCode: process.env.CANTEEN_CODE || randomUUID() }));
}

export default async function handler(req, res) {
  // vercel.json sends /api/<route> here as /api?__route=<route>; put the path back.
  const url = new URL(req.url, 'http://x');
  const route = url.searchParams.get('__route');
  if (route !== null) {
    url.searchParams.delete('__route');
    req.url = `/api/${route}${url.search}`;
  }
  try {
    ready ??= start();
    const handle = await ready;
    await handle(req, res);
  } catch (err) {
    ready = null;   // try to connect again on the next request
    console.error(err);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ message: 'The canteen server is starting or not set up yet. Try again in a moment.' }));
  }
}
