// The owner's "Today" summary, like the end-of-day summary in the C project.
import { PAY_METHODS } from './orders.js';
import { offsetMinutes, startOfDay } from './time.js';

export async function ownerSummary(db, now = Date.now()) {
  const today = startOfDay(now);
  const one = async (sql, ...args) => (await db.prepare(sql).get(today, ...args)).n;

  const orders = await one('SELECT COUNT(*) AS n FROM orders WHERE placed_at >= ?');
  const takings = await one('SELECT COALESCE(SUM(total), 0) AS n FROM orders WHERE placed_at >= ?');
  const refunds = await one('SELECT COALESCE(SUM(amount), 0) AS n FROM refunds WHERE created_at >= ?');
  const savings = await one('SELECT COALESCE(SUM(discount), 0) AS n FROM orders WHERE placed_at >= ?');

  const statusRows = await db.prepare('SELECT status, COUNT(*) AS n FROM orders WHERE placed_at >= ? GROUP BY status').all(today);
  const byStatus = Object.fromEntries(['preparing', 'ready', 'collected', 'cancelled'].map((s) =>
    [s, statusRows.find((r) => r.status === s)?.n ?? 0]));
  const payRows = await db.prepare('SELECT pay_method AS method, COALESCE(SUM(total), 0) AS n FROM orders WHERE placed_at >= ? GROUP BY pay_method').all(today);
  const byPayment = Object.fromEntries(PAY_METHODS.map((m) => [m, payRows.find((r) => r.method === m)?.n ?? 0]));

  // Dishes actually made: lines that ran out are left out.
  const topDishes = await db.prepare(`
    SELECT i.name, SUM(i.qty) AS qty, SUM(i.qty * i.price) AS revenue
    FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.placed_at >= ? AND i.ran_out = 0
    GROUP BY i.item_id ORDER BY qty DESC, revenue DESC LIMIT 5`).all(today);

  // The hour in the canteen's own time zone (see time.js).
  const hours = await db.prepare(`
    SELECT CAST(strftime('%H', placed_at / 1000 + ? * 60, 'unixepoch') AS INTEGER) AS hour, COUNT(*) AS orders
    FROM orders WHERE placed_at >= ? GROUP BY hour ORDER BY hour`).all(offsetMinutes(now), today);

  const ranOut = await db.prepare(`
    SELECT i.name, SUM(i.qty) AS qty FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.placed_at >= ? AND i.ran_out = 1 GROUP BY i.item_id ORDER BY qty DESC`).all(today);

  return {
    orders,
    takings,
    refunds,
    net: takings - refunds,
    average: orders ? Math.round(takings / orders) : 0,
    comboSavings: savings,
    byStatus,
    byPayment,
    topDishes,
    hours,
    ranOut,
  };
}
