# Darzi Register — درازی رجسٹر

An **offline-first, bilingual (English / اردو) order & measurement app** for local tailor shops.
Built as a installable PWA to replace the paper register — works on cheap Android phones,
works with no internet, and never sends your customers' data anywhere.

## Features

- **Offline-first** — everything is stored in IndexedDB on the device. No server, no accounts.
- **Bilingual EN / UR** — full RTL mirroring with Noto Naskh Arabic, works offline.
- **Phone + PIN lock** — 4-digit PIN (SHA-256 hashed), auto-locks after 10 minutes idle.
- **Customer lookup** — search by name or phone, copy previous measurements into a new order.
- **Order form** — measurements (teera, chhati, ghera, poncha…), style tiles, price, advance, balance.
- **Sanity checks** — range warnings (e.g. sleeve longer than length) and a confirmation screen.
- **Token-based queue** — sequential order tokens, pending list sorted by delivery date.
- **Status tracking** — received → cutting → stitching → ready → delivered, one tap at a time.
- **Receipts** — print-formatted slip, share to WhatsApp, or copy as text.
- **Eid quick-button** — computes the next Eid offline (Umm al-Qura) and sets delivery to Eid − 3 days.
- **Manual backup** — export / import all data as a JSON file.

## Tech

No build step, no framework tooling — plain HTML + CSS + vanilla JS.

| File | Purpose |
|---|---|
| `index.html` | All markup and screens |
| `styles.css` | Design system, light/dark, RTL, print styles |
| `app.js` | Alpine.js component — all app logic |
| `store.js` | IndexedDB wrapper |
| `i18n.js` | EN/UR dictionaries, measurement fields, statuses |
| `sw.js` | Service worker (offline app shell) |
| `manifest.webmanifest` | PWA install manifest |
| `vendor/alpine.min.js` | Alpine.js 3 (vendored, no CDN) |
| `fonts/` | Noto Naskh Arabic subsets (vendored, no CDN) |
| `icons/` | PWA icons |

## Run locally

Any static file server works:

```bash
python -m http.server 8000
# then open http://127.0.0.1:8000/index.html
```

> The service worker and `crypto.subtle` (PIN hashing) require a **secure context** —
> `https://` or `localhost` / `127.0.0.1`. Opening the file directly with `file://` will not work.

## Deploy

This is a static site — it runs on any static host (GitHub Pages, Netlify, Cloudflare Pages).

### GitHub Pages

```bash
gh repo create darzi-register --public --source=. --remote=origin --push
gh api repos/<owner>/darzi-register/pages -X POST \
  -f source[branch]=main -f source[path]=/
```

The site will be live at `https://<owner>.github.io/darzi-register/`.

> ⚠️ **Data is scoped to the origin.** IndexedDB lives on the domain, so if you change hosts
> later, existing users' data stays on the old domain. Pick your final domain before real
> users enter data, or use a custom domain so the host can be swapped without data loss.

## License

Private / all rights reserved unless otherwise stated.
