# Home365AI

An all-in-one household and neighbourhood portal covering:

- **Home Bills & Savings** — Recurring utility ledger, contract expiry alerts, smart bill-switching savings tracker, and household savings pots.
- **Cars & Property Marketplace** — Buy and sell cars and houses with search, saved listings, and one-tap WhatsApp seller inquiries.
- **Home Service Marketplace** — Vetted local tradespeople (heating, electrical/EV, gardening, cleaning) with bookings, reviews, and WhatsApp quotes.
- **WhatsApp Communication Hub** — Household/school/trades contact directory, reusable message templates, live WhatsApp bubble preview, `wa.me` direct launch, dispatch logging, and optional Meta WhatsApp Business Cloud API support.
- **Home & Child Management + Events** — Child profiles (school, allergies, weekly clubs, reward stars), interactive home and kids' task board, and family/community events with RSVPs.
- **Neighbourhood Discussion Board** — Categorised homeowner threads, upvotes, search, and live replies.

## Quick Start

```bash
npm install
npm run build
npm start
```

The server listens on `http://localhost:8080` (or `$PORT`) and persists state to `data/home365.json`.

### Optional: Live WhatsApp Business Cloud API

By default, the WhatsApp Hub works out-of-the-box using `https://wa.me` click-to-chat links and local dispatch logging. To enable direct server-side Meta WhatsApp Cloud API delivery, set:

```bash
export WHATSAPP_TOKEN="<your-meta-access-token>"
export WHATSAPP_PHONE_ID="<your-phone-number-id>"
```
