# QR Menu & Table Ordering

A web app for restaurants and cafés. Guests scan the QR code on their table, order from their phone and follow their food live. The kitchen gets tickets on a screen, and the owner runs the menu from a dashboard.

The demo restaurant, **Hearth & Fig**, and its dishes are fictional.

## Screens

| File | Who uses it | What it does |
|---|---|---|
| `index.html` | Visitors / clients | Landing page explaining the app, with links to the three screens |
| `menu.html?t=4` | Guests (phone) | Menu with photos, search, dietary filters, dish options and add-ons, cart, kitchen note, live order tracking, call a waiter / water / bill |
| `kitchen.html` | Kitchen (tablet / TV) | Live tickets in New → Preparing → Ready, chime on new orders, timers turn amber at 10 min and red at 15, tick off items, waiter calls, recall served orders |
| `admin.html` | Owner | Today's revenue, orders by hour, best sellers, change order status; edit prices and mark dishes sold out live; printable QR codes per table; restaurant name, currency, tax and service charge |

## Try it

Serve the folder (any static server), e.g.:

```
cd qr-menu
python3 -m http.server 8000
```

Open `http://localhost:8000/menu.html?t=4` and `http://localhost:8000/kitchen.html` side by side. Place an order, press **Start cooking** in the kitchen, and the guest's page updates. **Load a sample day** in the dashboard fills it with realistic orders.

## How it works

- Plain HTML, CSS and JavaScript: no build step and no framework.
- `js/data.js` holds the menu (categories, dishes, option groups).
- `js/store.js` holds all shared state (orders, waiter calls, price and sold-out overrides, settings) in `localStorage`. Tabs in the same browser stay in sync through the `storage` event.
- QR codes are made in the browser by `js/vendor/qrcode.js` (MIT, Kazuhiko Arase).

## Going live for a real restaurant

Because the data lives in one browser, a guest's phone and the kitchen tablet can't share it yet. To launch for real:

1. Replace the functions in `js/store.js` (`placeOrder`, `setStatus`, `call`, `setOverride`, …) with calls to a backend such as Supabase or Firebase. Keep the same function names so the three screens don't change.
2. Host the folder online (Vercel, Netlify or your own domain), then print the QR codes from **Dashboard → Tables & QR**.
3. Optional: online payment (Stripe), staff logins, and a printer for kitchen tickets.

Photos: Unsplash.
