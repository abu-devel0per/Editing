# QR Menu & Table Ordering

A web app for restaurants and cafés. Guests scan the QR code on their table (or the parcel QR at the counter), order from their phone and follow their food live. The kitchen gets tickets on a screen, and the owner runs the menu from a dashboard.

The demo restaurant, **Hearth & Fig**, and its dishes are fictional.

## Screens

| File | Who uses it | What it does |
|---|---|---|
| `index.html` | Visitors / clients | Landing page explaining the app, with links to the three screens |
| `menu.html?t=4` | Guests (phone) | Opens on a screen that confirms the table in large type. An "Ordering for" bar stays on screen with a Change button, and the send button names the table. Dine in or Parcel (name and phone, collect at the counter). Menu with photos, search, dish options and add-ons, kitchen note, live order tracking, call a waiter / water / bill |
| `menu.html?mode=parcel` | Parcel guests | Goes straight to the parcel form. Print this QR for the counter |
| `kitchen.html` | Kitchen (tablet / TV) | Live tickets in New → Preparing → Ready (parcel tickets carry a PARCEL badge and the guest's name, and end with "Picked up"), chime on new orders, timers turn amber at 10 min and red at 15, tick off items, waiter calls, recall served orders |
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
- `js/store.js` holds all shared state. With `js/config.js` filled in, it uses Supabase: guests can only read; orders, status changes and settings go through database functions, and staff actions need a PIN (demo PIN: **1234**). Realtime pushes changes to every screen. Without a config it falls back to `localStorage` (demo mode).
- Type: Apple’s San Francisco (system font) on iPhone, iPad and Mac; Inter, bundled in `fonts/` (SIL Open Font License), everywhere else.
- Light and dark themes: follows the phone’s setting, with a switch on every screen (`js/theme.js`). The choice is remembered.
- QR codes are made in the browser by `js/vendor/qrcode.js` (MIT, Kazuhiko Arase).

Photos: Unsplash.
