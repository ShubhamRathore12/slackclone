# Scalability Architecture

## What's already built in

### Database (Supabase / PostgreSQL)
- **Composite indexes** on all hot paths:
  - `messages(channel_id, created_at DESC)` — channel message queries
  - `messages(dm_channel_id, created_at DESC)` — DM queries
  - `messages(thread_id, created_at ASC)` — thread queries
  - `workspace_members(user_id)`, `channel_members(user_id)` — RLS policy lookups
- **BRIN index** (commented, enable at 100M+ messages) for time-range scans
- **Connection pooling**: Use Supabase's Supavisor URL (`?pgbouncer=true`) for serverless functions

### API / Edge
- **Proxy runs on Edge Runtime** — auth checks at the CDN edge globally (<50ms)
- **Cursor-based pagination** — loads 50 msgs at a time, fetches older on scroll-up
- **No N+1 queries** — user data cached in-memory client-side; reaction fetches debounced 150ms

### Client
- **Optimistic updates** — messages appear instantly, rolled back on failure
- **Client-side rate limiting** — 5 messages per 3 seconds per client
- **Store eviction** — max 200 messages per channel in Zustand (oldest evicted)
- **Realtime debouncing** — burst reactions collapsed into 1 fetch per 150ms window

## What to add at each scale tier

### 10K concurrent users
- [ ] **Supabase Realtime limits**: Supabase free tier = 200 concurrent connections.
      Upgrade to Pro or use `broadcast` mode instead of `postgres_changes` for messages
- [ ] **CDN for avatars**: Move `avatar_url` to Supabase Storage with CDN transform URLs
- [ ] **Server-side rate limiting**: Add Upstash Redis rate limiter in API routes

```ts
// Rate limit with Upstash (add to message insert API route)
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '10 s'),
});
```

### 100K concurrent users
- [ ] **Broadcast channels**: Switch realtime from `postgres_changes` to `broadcast`
      (scales to 100K connections vs 10K for postgres_changes)
- [ ] **Read replicas**: Enable Supabase read replicas for message fetches
- [ ] **Message search**: Add `pg_trgm` extension + GIN index for full-text search
- [ ] **Presence via Redis**: Move online/offline status to Upstash Redis pub/sub

```sql
-- Add for full-text search
create extension if not exists pg_trgm;
create index idx_messages_content_trgm on public.messages using gin (content gin_trgm_ops);
```

### 1M+ concurrent users (Slack-scale)
- [ ] **Message partitioning**: Partition `messages` table by `created_at` month
- [ ] **Separate write/read paths**: Use Kafka/SQS for message ingestion, read from replicas
- [ ] **Websocket clustering**: Use dedicated WS servers (Socket.io + Redis adapter)
- [ ] **Global deployment**: Deploy to multiple Supabase regions, route by workspace

## Supabase connection string for serverless (prevents connection exhaustion)

In `src/lib/supabase/server.ts`, use the pooler URL:
```
postgresql://postgres:[password]@[project-ref].pooler.supabase.com:6543/postgres?pgbouncer=true
```

## Load test targets
| Metric | Current | With Redis cache |
|--------|---------|-----------------|
| Message insert p99 | ~50ms | ~20ms |
| Channel load (50 msgs) | ~80ms | ~5ms (cached) |
| Auth check (proxy) | ~30ms | ~5ms (Edge JWT) |
| Realtime delivery | ~100ms | ~50ms |
