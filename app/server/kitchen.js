// The token system. The kitchen is a circular queue with 50 slots, the same
// idea as the C project:
//   a new order takes the slot after REAR:   (rear + 1) % 50
//   the order at FRONT is the next one to be marked ready
// An order that is "preparing" occupies its slot. Orders stay side by side
// from FRONT to REAR, so the slot after REAR is free unless all 50 are used.
// Ready orders wait on the pickup shelf (20 places) until handed over.
// A cancelled order leaves from the middle. Like queue_remove_token in the C
// project, every order behind it moves one slot toward the front, so the
// orders stay side by side and REAR steps back by one.
import { transaction } from './db.js';
import { AppError } from './errors.js';
import { outOfStockCount } from './stock.js';
import { startOfDay } from './time.js';

export const KITCHEN_SLOTS = 50;
export const SHELF_SLOTS = 20;

const countWith = async (db, status) => (await db.prepare('SELECT COUNT(*) AS n FROM orders WHERE status = ?').get(status)).n;

export const kitchenFull = async (db) => (await countWith(db, 'preparing')) >= KITCHEN_SLOTS;

// The newest order that took a slot. Its slot is REAR.
const newest = (db) => db.prepare("SELECT slot, number FROM orders WHERE status != 'cancelled' ORDER BY id DESC LIMIT 1").get();

// The slot for a new order.
export async function nextSlot(db) {
  if (await kitchenFull(db)) throw new AppError(409, 'The kitchen is full right now. Try again in a few minutes.');
  const last = await newest(db);
  return last ? (last.slot + 1) % KITCHEN_SLOTS : 0;
}

// Move the front order from the kitchen to the pickup shelf. The screen says
// which token it saw at the front, so a double click cannot move two orders.
export function markReady(db, token) {
  return transaction(db, async (db) => {
    const front = await db.prepare("SELECT id, number FROM orders WHERE status = 'preparing' ORDER BY id LIMIT 1").get();
    if (!front) throw new AppError(409, 'There are no orders in the kitchen.');
    if (front.number !== token) throw new AppError(409, 'The front order has already moved on.');
    if (await countWith(db, 'ready') >= SHELF_SLOTS) {
      throw new AppError(409, 'The pickup shelf is full. Hand over a ready order first.');
    }
    await db.prepare("UPDATE orders SET status = 'ready', ready_at = ? WHERE id = ?").run(Date.now(), front.id);
  });
}

// Take an order out of the middle of the kitchen queue (it was cancelled).
// Call inside a transaction.
export async function removeFromKitchen(db, orderId) {
  await db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'preparing'").run(orderId);
  await db.prepare(`UPDATE orders SET slot = (slot + ${KITCHEN_SLOTS - 1}) % ${KITCHEN_SLOTS} WHERE status = 'preparing' AND id > ?`).run(orderId);
}

export async function handOver(db, token) {
  if (!Number.isInteger(token)) throw new AppError(400, 'Which token?');
  const { changes } = await db.prepare("UPDATE orders SET status = 'collected', collected_at = ? WHERE number = ? AND status = 'ready'")
    .run(Date.now(), token);
  if (!changes) throw new AppError(409, `Token ${token} is not waiting on the pickup shelf.`);
}

async function ordersWith(db, status, sort) {
  const orders = await db.prepare(`
    SELECT o.id, o.number AS token, o.slot, o.placed_at AS placedAt, o.ready_at AS readyAt, o.note,
           COALESCE(o.label, s.name) AS name
    FROM orders o JOIN students s ON s.id = o.student_id
    WHERE o.status = ? ORDER BY ${sort}`).all(status);
  if (!orders.length) return [];
  // The dishes of all these orders in one go, then shared out to each order.
  const lines = await db.prepare(`
    SELECT i.order_id AS orderId, i.item_id AS id, i.name, i.qty, i.ran_out AS ranOut
    FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status = ? ORDER BY i.rowid`).all(status);
  return orders.map((o) => ({
    ...o,
    items: lines.filter((l) => l.orderId === o.id).map(({ id, name, qty, ranOut }) => ({ id, name, qty, ranOut: Boolean(ranOut) })),
  }));
}

// FRONT, REAR and COUNT of the kitchen queue for a list of cooking orders.
async function queueOf(db, orders) {
  const last = await newest(db);
  const rear = last ? last.slot : -1;
  const front = orders.length ? orders[0].slot : (rear + 1) % KITCHEN_SLOTS;
  return { capacity: KITCHEN_SLOTS, count: orders.length, front, rear, orders };
}

// Everything the owner screen shows.
export async function ownerState(db) {
  const kitchen = await ordersWith(db, 'preparing', 'o.id');
  const shelf = await ordersWith(db, 'ready', 'o.ready_at, o.id');
  const today = startOfDay();
  const n = async (sql) => (await db.prepare(sql).get(today)).n;
  return {
    kitchen: await queueOf(db, kitchen),
    shelf: { capacity: SHELF_SLOTS, count: shelf.length, orders: shelf },
    collectedToday: await n('SELECT COUNT(*) AS n FROM orders WHERE collected_at >= ?'),
    // Takings today, less what was refunded.
    paidToday: await n('SELECT COALESCE(SUM(total), 0) AS n FROM orders WHERE placed_at >= ?')
      - await n('SELECT COALESCE(SUM(amount), 0) AS n FROM refunds WHERE created_at >= ?'),
    outOfStock: await outOfStockCount(db),
    now: Date.now(),
  };
}

// The public token board: token numbers only, never names.
export async function board(db) {
  const numbers = async (status, sort) =>
    (await db.prepare(`SELECT number FROM orders WHERE status = ? ORDER BY ${sort}`).all(status)).map((r) => r.number);
  return {
    preparing: await numbers('preparing', 'id'),
    ready: await numbers('ready', 'ready_at DESC, id DESC'),   // newest first
    capacity: KITCHEN_SLOTS,
    // The queue for the round dial: token numbers and slots, never names.
    kitchen: await queueOf(db, await db.prepare("SELECT number AS token, slot FROM orders WHERE status = 'preparing' ORDER BY id").all()),
  };
}
