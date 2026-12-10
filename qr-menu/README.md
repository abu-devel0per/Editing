# QR Menu & Table Ordering

A web app for restaurants and cafés. Guests scan the QR code on their table (or the parcel QR at the counter), order from their phone and follow their food live. The kitchen gets tickets on a screen, and the owner runs the menu from a dashboard.

The demo restaurant, **Hearth & Fig**, and its dishes are fictional.

## Screens

| File | Who uses it | What it does |
|---|---|---|
| `index.html` | Visitors / clients | Landing page explaining the app, with links to the three screens |
| `menu.html` | Guests (phone) | Dine in or Parcel. Dine-in guests pick their table, then confirm with "Start order at Table N". Parcel guests give a name and an optional phone (10 digits, or +91 and 10 digits). An "Ordering for" bar stays on screen with a Change button. Menu with photos, search, dish options and add-ons, kitchen note, live order tracking, call a waiter / water / bill. When everything is served or collected: Order more, Rate us on Google, Start a fresh order. "Past orders" lists earlier visits on this phone, with Order again |
| `menu.html?mode=dine` / `?mode=parcel` | Guests | Opens straight on the table picker / the parcel form. Print the parcel QR for the counter |
| `kitchen.html` | Kitchen (tablet / TV) | Staff sign in with their name, role and the kitchen PIN (this starts a shift for attendance). Live tickets in New → Preparing → Ready, chime on new orders, timers, tick off items, waiter calls. **+** places an order for a guest without a phone (dine in or parcel). **History** lists every order with times, phone and items, and can bring a served order back |
| `admin.html` | Owner (owner PIN only) | Today's numbers and live orders, **+ New order**; **History** with date ranges, search, revenue per day or hour, top dishes, busiest hours and CSV export; menu manager: add, edit and delete dishes (photo, name, description, price, category, labels) and mark sold out; **Staff**: who is on duty, attendance by day, end a shift, change the owner and kitchen PINs; printable QR codes; settings: name, logo (shown on every screen, or the first letter of the name), currency, tax, service charge and Google review link |

## Try it

Serve the folder (any static server), e.g.:

```
cd qr-menu
python3 -m http.server 8000
```

Open `http://localhost:8000/menu.html` and `http://localhost:8000/kitchen.html` side by side. Place an order, press **Start cooking** in the kitchen, and the guest's page updates. **Load a sample day** in the dashboard fills it with realistic orders.

## How it works

- Plain HTML, CSS and JavaScript: no build step and no framework.
- `js/data.js` holds the menu (categories, dishes, option groups).
- `js/store.js` holds all shared state. With `js/config.js` filled in, it uses Supabase: guests can only read; orders, status changes and settings go through database functions, and staff actions need a PIN. The kitchen PIN (demo **1111**) opens only the kitchen screen; the owner PIN (demo **1234**) opens the kitchen and the dashboard. PINs are stored hashed and checked on the server. Realtime pushes changes to every screen. Without a config it falls back to `localStorage` (demo mode).
- Type: Apple’s San Francisco (system font) on iPhone, iPad and Mac; Inter, bundled in `fonts/` (SIL Open Font License), everywhere else.
- Light and dark themes: follows the phone’s setting, with a switch on every screen (`js/theme.js`). The choice is remembered.
- Every phone gets its own id, and every sitting (or parcel) its own visit id, so each phone only sees its own orders: a new guest at the same table, or a second phone at it, starts on a fresh screen. A visit that finished more than an hour ago starts fresh too.
- Phone numbers are stored in a private table that only staff (with the PIN) can read; the server checks the format too.
- QR codes are made in the browser by `js/vendor/qrcode.js` (MIT, Kazuhiko Arase).

Photos: Unsplash.
