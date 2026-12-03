# CampusBite ordering app

Students order and pay from a phone. This is separate from the C circular-queue
project in the rest of this repository, which is unchanged.

**Live:** https://campus-bite-dsce.vercel.app · try the circular queue at
https://campus-bite-dsce.vercel.app/#/how (no sign-in needed). Payments are
pretend; no real money is taken.

## Run it

Needs Node 24 or newer. In the `app` folder:

    npm install
    npm run build
    npm start

Then open http://localhost:4000. Sign in with a demo account from
`server/seed.js`. All names, USNs and PINs there are invented.

`npm test` runs the server tests.

## What works now

**Students** (http://localhost:4000)

- Sign up with name, USN and a 4 to 6 digit PIN, or sign in. The sign-in page
  shows the live kitchen queue as a round dial (token numbers only)
- The whole menu on one page (Meals, Snacks, Drinks, Combos) with chips that
  jump to each section, a search box, and "Bestseller" on the three dishes
  ordered most this week. On a laptop the dishes sit side by side as picture
  cards. Tap a dish to see it in full (photo, time, calories, matching combo)
- Tapping Add sends a small picture of the dish into the cart
- The cart grows with its items, suggests the dish that completes a combo, and
  takes a note for the kitchen ("less spicy"); the owner sees the note
- Order progress like food apps: Paid, Cooking, Ready to collect, Collected
- Calories for each dish; protein is shown on high-protein dishes (15 g or
  more), with a "High protein" filter
- Star favourite dishes and filter by them; "Order again" on past orders
- Meal combos: when the cart has all the dishes of a combo, the saving comes
  off the total
- A "How it works" page (http://localhost:4000/#/how) with a small circular
  queue to try: add orders, mark them ready, cancel one from the middle. It is
  shown as a 3D serving tray (plates drop onto the slot after REAR, the tray
  turns to bring FRONT round, a spark runs round the rim when REAR wraps to
  slot 0; drag it to look round). A "Flat dial" button shows the flat version,
  which is the default for people who turn off animations
- Pretend payment (no real money) and a token number
- Estimated time, and how many orders are ahead
- A live token board
- A "your food is ready" alert while the app is open
- Order history
- A dish that runs out after paying is refunded. The student chooses the
  canteen wallet (instant, spent only at this canteen) or the original UPI or
  card (a pretend refund that arrives in 2 to 3 days). The wallet can pay for
  the next order.
- "Only 3 left" and "Out of stock" on the menu, and a cart that says what to fix

**Canteen owner** (http://localhost:4000/#/owner, demo account in `server/seed.js`)

- Sign up needs the canteen code (`CANTEEN_CODE` in `server/seed.js`, or set
  the `CANTEEN_CODE` setting on the server). Change it before going online
- Today tab: orders, takings, refunds, average order, top dishes, orders by
  hour, how students paid

- Incoming orders as they arrive
- The kitchen queue drawn as a 50-slot dial with FRONT and REAR
- Mark the front order ready, hand orders over from the pickup shelf (20 places)
- "Add sample orders" to fill the kitchen for a demo (they use up stock)
- "Ran out?" on a waiting order: pick the dish that cannot be made. The
  student is refunded for it and the dish is marked out of stock. If nothing in
  the order can be made, the order is cancelled and leaves the kitchen queue;
  the orders behind it move up one slot, like the C queue.
- Stock screen: starting quantity and quantity left for each dish, and an
  out-of-stock switch. Every dish starts at 60. Paying takes stock, so two
  students cannot buy the same last plate.

For a demo, open the student side and the owner side in two tabs.

Marking a dish out of stock on the Stock screen stops new orders only. For
orders already paid, use "Ran out?" on the order.

Calories and protein are rough values for one serving from typical recipes.
Change them in `server/seed.js` to match your own canteen. The alert does not reach a phone when the app is closed.

## Dish photos

The photos in `web/public/food` are from Unsplash (unsplash.com), Pexels
(pexels.com) and Wikimedia Commons, under the Unsplash License, the Pexels
License and CC0 (public domain): free to use,
including in apps, with no permission or payment needed. Credit is not required, but the photographers are still named
in `web/src/photo-credits.json` and on the app's Photo credits page. They are
not photos of this canteen's food. To use your own photo, replace the file
with the same name (any size; it is cropped to fit).

## Open it on a phone

With the phone on the same Wi-Fi as the laptop (PowerShell):

    $env:HOST = "0.0.0.0"; npm start

Then open `http://<laptop IP address>:4000` on the phone. Other people on that
Wi-Fi can reach the app while it runs.

## Put it online (Vercel + Turso)

Vercel runs the server in short-lived pieces, so a database file on disk would
be wiped. Online, the app uses a free **Turso** database instead (the same kind
of SQLite database, kept on the internet). On this computer nothing changes: it
still uses the file in `data/`.

1. **Turso:** create a database at turso.tech. Copy its URL (starts with
   `libsql://`) and create a token for it.
2. **Vercel:** Add New → Project → import this GitHub repository. Set
   **Root Directory** to `app`.
3. Under **Environment Variables** add:

   | Name | Value |
   |---|---|
   | `TURSO_DATABASE_URL` | the Turso URL |
   | `TURSO_AUTH_TOKEN` | the Turso token |
   | `CANTEEN_CODE` | a new secret code for owner sign-up |
   | `TZ_OFFSET_MIN` | `330` (India time) |
   | `OWNER_PASSWORD` | optional: a new password for the demo owner `canteen` |

4. Press **Deploy**. Tables and the menu are created on the first visit.

The demo owner password and canteen code in `server/seed.js` are public, so
they are never used online. The demo student accounts are still created.

## Folders

| Folder | What is in it |
|---|---|
| `server/` | Web server, sign-in, orders and the database (SQLite here, Turso online) |
| `api/` | The entry point Vercel runs for /api requests |
| `web/` | The screens (React) |
| `test/` | Server tests |
| `data/` | The database file, created on first start. Delete it to reset the demo. |
