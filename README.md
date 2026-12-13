# QRFly — QR Code Generator

A modern, minimalist QR code generator with **expiring links**, **custom styles** (colors, dot shapes, center logo/text, captions) and an **admin dashboard** with usage stats.

Runs fully on localhost. Free to use, no user registration required.

---

## What's inside

| Folder | Stack | Runs on |
|---|---|---|
| `Backend` | Node.js + Express + MongoDB (Mongoose) | http://localhost:5000 |
| `Frontend` | React + Vite | http://localhost:5173 |

### Features
- **Paste a link** → get a QR code (no sign-up).
- **Expiry**: 7 days · 15 days · 30 days · Never · **Custom** (any amount of seconds / minutes / hours / days / weeks / months).
  - The QR encodes a redirect link (`http://localhost:5000/r/<id>`). When it expires, scanning shows a friendly "expired" page. Scans are counted.
- **Styling**: QR color, background color, corner-eye color, dot shape (square / rounded / dots / classy), corner shape (square / rounded / circle), **logo in the middle** (image upload), **text in the middle**, **caption text under the QR**.
- **Live preview** while you customize.
- **Download** as PNG or SVG, plus copy-link button.
- **Dark & light mode** with a toggle (follows your system preference by default).
- **Admin panel** at `/admin`: register yourself as the **first** admin (user ID + password), then log in to see:
  - Total QR codes generated, active vs. expired
  - Total scans (redirects served)
  - Unique visitors + total page visits
  - 14-day creation chart and the 10 most recent QR codes

---

## Prerequisites
- **Node.js** (v18+)
- **MongoDB** running on `mongodb://127.0.0.1:27017`
  - If the Windows service is not running, start `mongod` manually:
    ```
    & "C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe" --config "C:\Program Files\MongoDB\Server\8.0\bin\mongod.cfg"
    ```

## Setup

### 1. Backend
```bash
cd Backend
npm install
npm start        # or: npm run dev (auto-restart on changes)
```
Config lives in `Backend/.env`:
- `PORT` — backend port (default 5000)
- `MONGODB_URI` — database connection
- `JWT_SECRET` — secret for admin session tokens (already generated, replace it if you like)
- `QR_BASE_URL` — the base URL **encoded inside QR codes**. Keep `http://localhost:5000` while developing. **When you publish, set this to your real public domain** (e.g. `https://qrfly.yourdomain.com`) — QR codes created before the change will still point at the old URL, so set it before distributing codes.

### 2. Frontend
```bash
cd Frontend
npm install
npm run dev
```
Open **http://localhost:5173** and start generating.

### 3. Admin panel
Open **http://localhost:5173/admin**.
- First visit → **register** yourself as admin (user ID + password).
- After that the register option closes automatically (only one admin can exist) and you log in with those credentials.

---

## How expiry works
1. Every QR code encodes a short link like `http://localhost:5000/r/Ab3xY9` (not the raw target).
2. When scanned, the backend checks the stored expiry:
   - **Not expired** → visitor is redirected to your link (scan counter +1).
   - **Expired** → a clean "This QR code has expired" page is shown.
3. `Never` codes simply have no expiry timestamp.

## Testing scans from a phone (same Wi-Fi)
`localhost` only resolves on your own machine. To test scanning with a phone:
1. Find your PC's LAN IP (`ipconfig` → IPv4 Address, e.g. `192.168.1.20`).
2. Set `QR_BASE_URL=http://192.168.1.20:5000` in `Backend/.env` and restart the backend.
3. Regenerate the QR and scan it.

## Publishing later (summary)
1. Deploy the backend (any Node host / VPS) with a real MongoDB URI and domain.
2. Set `QR_BASE_URL` to the public domain **before** you hand out QR codes.
3. Build the frontend (`npm run build` inside `Frontend`) and serve the static `dist/` folder from the backend or any static host, proxying `/api` and `/r` to the backend.

## Planned improvements (to implement later)
- **Server-side protection for the admin dashboard.** Right now the admin panel lives at a secret URL with no link in the UI, and it is secured by the admin login (registration closes after the first admin). However, because this is a client-side React app, the secret path is still visible to anyone who inspects the JavaScript bundle — it is a hidden door, not a locked one. When required, we will harden this by moving the admin dashboard behind **server-side authentication** (e.g. server-rendered login session / middleware-guarded admin routes on the backend) so the panel is never reachable without valid credentials.
