// Meal combos: dishes that cost less when bought together. A combo is not a
// separate dish. When the cart holds every dish of a combo, the combo's saving
// comes off the total, as many times as the combo fits.
import { COMBOS } from './seed.js';

// The combos with their dishes looked up on today's menu.
export async function listCombos(db) {
  const find = db.prepare(`SELECT id, name, price, photo, left_qty AS "left", (sold_out = 1 OR left_qty = 0) AS soldOut
                           FROM menu_items WHERE name = ?`);
  const combos = [];
  for (const [k, combo] of COMBOS.entries()) {
    const items = [];
    for (const [name, qty] of combo.items) items.push({ ...(await find.get(name)), qty });
    if (items.some((i) => !i.id)) continue;          // a dish was taken off the menu
    const full = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    combos.push({
      id: k + 1,
      name: combo.name,
      items: items.map(({ id, name, qty, photo, price }) => ({ id, name, qty, photo, price })),
      full,
      price: combo.price,
      saving: full - combo.price,
      available: items.every((i) => !i.soldOut && i.left >= i.qty),
    });
  }
  return combos;
}

// How much the combos take off for these lines: [{ id, qty }].
export async function comboDiscount(db, lines) {
  const have = new Map(lines.map((l) => [l.id, l.qty]));
  const applied = [];
  let discount = 0;
  for (const combo of await listCombos(db)) {
    const times = Math.min(...combo.items.map((i) => Math.floor((have.get(i.id) ?? 0) / i.qty)));
    if (times < 1) continue;
    for (const i of combo.items) have.set(i.id, have.get(i.id) - i.qty * times);
    discount += combo.saving * times;
    applied.push({ name: combo.name, times, saving: combo.saving * times });
  }
  return { discount, applied };
}
