# Allo Inventory Platform

A Next.js multi-warehouse inventory and order-fulfillment platform with real-time stock reservation. Solves the checkout race condition: hold stock temporarily during payment while preventing overselling.

## Local Setup

### Prerequisites
- Node.js 18+
- Hosted PostgreSQL (Supabase, Neon, Railway — all free tiers work)
- Hosted Redis (Upstash, Redis Cloud — both free tiers work)

### 1. Clone and Install
```bash
git clone https://github.com/your-org/allo-inventory
cd allo-inventory
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
# Fill in DATABASE_URL, REDIS_URL, CRON_SECRET
```

### 3. Run Migrations
```bash
npx prisma migrate deploy
```

### 4. Seed the Database
```bash
npx prisma db seed
```
Creates 3 warehouses, 6 products, and stock levels per product per warehouse.

### 5. Start Dev Server
```bash
npm run dev
# Open http://localhost:3000
```

---

## How Concurrency Is Handled

The race condition: two requests see `available = 1`, both pass the check, both reserve the last unit.

**Solution: Redis Distributed Lock**

On `POST /api/reservations` for a `(productId, warehouseId)` pair:
1. Acquire Redis lock: `SET lock:product:warehouse token NX PX 5000` — atomic, only one requester wins.
2. Inside lock: re-read stock from Postgres, check availability, create reservation + increment `reserved` in a single Postgres transaction.
3. Release lock via Lua script (only deletes if token matches — prevents releasing someone else's lock).

Failed lock acquisitions retry up to 3x with 50ms/100ms/150ms backoff, then return 503.

This serializes the read-check-write cycle per product+warehouse. Two simultaneous last-unit requests: one creates the reservation, the second sees `available = 0` and correctly gets 409.

---

## Reservation Expiry

**Two complementary mechanisms:**

### 1. Vercel Cron (every 5 minutes)
`vercel.json` schedules `/api/cron/expire-reservations` every 5 minutes. It queries all `PENDING` reservations where `expiresAt < NOW()`, marks them `RELEASED`, and decrements `reserved` — in a transaction batched by product+warehouse.

### 2. Lazy Release on Read
Every `GET /api/products` and `GET /api/reservations/:id` call also runs the expiry sweep. This catches expiry immediately for active sessions.

**Why not a background worker?** Vercel's serverless environment doesn't support persistent processes. Cron + lazy cleanup gives sub-5-minute release without additional infrastructure.

**Trade-off:** Stock may appear held for up to 5 minutes post-expiry if no reads occur. For higher precision, Redis keyspace notifications with a background consumer would release stock within seconds.

---

## Idempotency

Both `POST /api/reservations` and `POST /api/reservations/:id/confirm` support the `Idempotency-Key` header.

**Flow:**
1. Check Redis for `idempotency:{endpoint}:{key}`.
2. If found → return cached `{statusCode, body}` immediately with `X-Idempotency-Replayed: true`.
3. If not found → execute, store result in Redis with 24h TTL.

**Only successful operations (201/200) are cached.** Failed attempts (409, 500) are not, so retrying after a transient error re-attempts the operation.

Redis is used over Postgres for idempotency: lower latency lookups and automatic TTL expiry. Keys are namespaced by endpoint to prevent collisions.

---

## Data Model

```
StockLevel.available = totalUnits - reserved  (computed on read)

On CONFIRM: totalUnits -= qty AND reserved -= qty  (permanently removes units)
On RELEASE: reserved -= qty only  (returns units to available pool)
```

---

## Trade-offs & Future Work

- **Optimistic locking fallback**: `SELECT ... FOR UPDATE` on StockLevel would eliminate Redis dependency for correctness, making Redis a performance layer only.
- **WebSockets/SSE**: Stock polling every 30s works but sub-second updates are better for high-traffic SKUs.
- **Auth**: Reservations aren't tied to users. Production would bind them to authenticated sessions.
- **Payment integration**: "Confirm" is simulated. Real flow: Razorpay/Stripe webhook → confirm endpoint.
- **Precise expiry**: Redis keyspace notifications + background consumer = seconds-accurate release vs. 5-minute cron.
- **Lock TTL edge case**: 5s lock TTL. If DB transaction exceeds 5s (very unlikely), another request could acquire the lock concurrently. A heartbeat or longer TTL addresses this.
