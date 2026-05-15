# Wave 5 Runbook — Production Verification

**Spec:** 040-health-ratelimit
**Branch:** `feat/040-health-ratelimit` (worktree: `.worktrees/040-health-ratelimit/`)
**Fly org:** `personal` (NOT `deznode` — `tasks.md` was wrong; corrected here)
**Fly app:** `skrebe` (region `iad`)
**Run from:** any terminal with `flyctl` authenticated as `jscosta88@gmail.com`

> Use a real interactive terminal (Terminal.app / iTerm / your editor's integrated terminal) — `flyctl` prompts for ProdPack/eviction/app-attach and the Claude Code shell wrapper is non-interactive.

---

## Pre-flight (one-time)

```bash
fly auth whoami                  # expect: jscosta88@gmail.com
fly status --app skrebe          # expect: app exists, region iad (may be suspended)
fly redis list                   # expect: empty before T-22
```

If `fly status` shows the app is suspended, that's fine — `fly deploy` will wake it.

---

## T-22 — Provision Upstash Redis

**Goal:** Create a free-tier Upstash Redis instance in `iad`, attached to `skrebe`.

```bash
fly redis create \
  --name skrebe-ratelimit \
  --region iad \
  --no-replicas \
  --enable-eviction
```

**Interactive prompts you'll see:**

| Prompt                        | Answer                       | Why                                                       |
| ----------------------------- | ---------------------------- | --------------------------------------------------------- |
| ProdPack add-on ($200/mo)     | **No**                       | Free tier is fine; ProdPack adds RBAC/audit we don't need |
| Plan                          | **Pay-as-you-go**            | $0 idle, $0.2 per 100K commands; 10GB limit               |
| Eviction policy (if re-asked) | **allkeys-lru** (or default) | `--enable-eviction` is already set                        |

**Expected final output:** prints a `redis://default:<password>@<host>:6379` URL.

> ⚠️ **The `redis://` URL is NOT what our code uses.** Our code uses Upstash's REST API (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`). The Fly-managed Upstash instance has a corresponding REST endpoint accessible via the Upstash dashboard — see next step.

**Acceptance:**

```bash
fly redis list
# expect: skrebe-ratelimit listed, plan=Pay-as-you-go, region=iad
```

---

## T-22a — Fetch REST credentials and set as Fly secrets

Fly's `fly redis create` only auto-sets `REDIS_URL` (TCP). For REST, fetch from Upstash dashboard:

```bash
fly redis dashboard personal
# opens browser to Upstash console for the org (NOT a per-DB URL)
# Note: argument is the org slug, not the DB name (running with the DB name errors:
#   "input:3:2: organization Could not find")
```

In the Upstash dashboard:

1. Click the `skrebe-ratelimit` database
2. Scroll to **REST API** section
3. Copy `UPSTASH_REDIS_REST_URL` (looks like `https://<id>.upstash.io`)
4. Copy `UPSTASH_REDIS_REST_TOKEN` (long JWT-ish string)

Set them as secrets on `skrebe`:

```bash
fly secrets set \
  UPSTASH_REDIS_REST_URL="<paste url>" \
  UPSTASH_REDIS_REST_TOKEN="<paste token>" \
  --app skrebe
```

This will trigger a redeploy automatically — that's OK, the current `main` doesn't use these secrets yet so the redeploy is a no-op functionally. Wait for it to finish before T-23.

**Acceptance:**

```bash
fly secrets list --app skrebe | grep UPSTASH
# expect: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, each with a digest column populated
```

---

## (Between T-22a and T-23) — Land the code on main

Wave 5 walkthrough assumed PR is merged. From the worktree:

```bash
# From /Users/jcosta/Projects/papia-studio/.worktrees/040-health-ratelimit/
gh pr create --base main --head feat/040-health-ratelimit \
  --title "feat(skrebe-web): production health endpoint + Upstash rate limiter (spec 040)" \
  --body-file - <<'EOF'
## Summary
- Migrate rate limiter from in-process Map to Upstash Redis via `@upstash/ratelimit` v2 (survives Fly cold starts)
- Two-layer defense: IP token-bucket (60/hr burst) + tier sliding-window (anon 5/hr, auth 50/day)
- Keep `/api/health` shallow (zero deps) per Fly guidance; add off-band `/api/health/deep` for ops visibility
- ADR-0015 captures the decision; risk register entries flipped to Closed; `RELEASING.md` documents one-time Upstash provisioning

## Test plan
- [x] `pnpm test:web` — 599 tests passing (Waves 1-3)
- [x] `pnpm lint` clean
- [ ] T-22 — Upstash provisioned (`fly redis create`)
- [ ] T-23 — `fly deploy` succeeds; no `MissingUpstashConfig` in logs
- [ ] T-24 — Both endpoints return 200 from outside Fly
- [ ] T-25 — Rate limit persists across `fly scale count 0/1` cold start
- [ ] T-26 — 24h log monitoring clean

See `arkhe/specs/040-health-ratelimit/` for full spec/plan/ADR-0015.
EOF
```

Review, then squash-merge (or merge however the repo convention dictates).

---

## T-23 — Deploy

After PR is merged and `main` has the new code:

```bash
cd /Users/jcosta/Projects/papia-studio   # the main worktree, on main branch
git checkout main && git pull
fly deploy --app skrebe
```

Watch for these in the deploy output / `fly logs --app skrebe`:

- ✅ Build succeeds
- ✅ New machine becomes healthy (Fly health check on the shallow `/api/health`)
- ❌ **NOT expected:** `Error: MissingUpstashConfig` — would mean T-22a secrets are missing/typo'd

**Acceptance:**

```bash
fly status --app skrebe
# expect: state=started, version bumped, checks passing
fly logs --app skrebe | grep -i "MissingUpstashConfig" || echo "OK — no Upstash config errors"
```

---

## T-24 — Probe both endpoints from outside Fly

```bash
curl -s -w "\nHTTP %{http_code}\n" https://papia.studio/api/health
curl -s -w "\nHTTP %{http_code}\n" https://papia.studio/api/health/deep
```

**Expected:**

- `/api/health` → `HTTP 200`, body `{"status":"ok","uptime_seconds":<number>}`
- `/api/health/deep` → `HTTP 200`, body includes:
  ```json
  {
    "status": "ok",
    "checks": {
      "clerk_env": true,
      "gemini_env": true,
      "upstash_env": true,
      "upstash_reachable": true,
      "uptime_seconds": <number>
    },
    "version": "<fly image ref>",
    "timestamp": "<ISO-8601>"
  }
  ```

If `upstash_reachable: false` → check T-22a secrets and `fly logs` for Upstash timeout.

---

## T-25 — Cold-start persistence verification (destructive)

> ⚠️ **This briefly takes `skrebe` offline** while scaling to 0 and back to 1.
> Consider running outside peak hours.

```bash
# Step 1: trigger a few rate-limited requests as anonymous
for i in 1 2 3 4 5; do
  curl -s -w "%{http_code}\n" -X POST https://papia.studio/api/translate \
    -H "Content-Type: application/json" \
    -d '{"text":"hello","sourceLang":"en","targetLang":"kea"}' \
    -o /dev/null
  sleep 1
done
# expect: 4-5 of these return 200 or 401 (depends on auth); after 5 (anon quota), 6th returns 429
```

```bash
# Step 2: force cold start
fly scale count 0 --app skrebe   # site goes down
sleep 5
fly scale count 1 --app skrebe   # site comes back, new machine, no in-memory state
fly status --app skrebe          # wait for state=started
```

```bash
# Step 3: 6th anon request from same IP should still 429 (state read from Upstash, not local memory)
curl -s -w "%{http_code}\n" -X POST https://papia.studio/api/translate \
  -H "Content-Type: application/json" \
  -d '{"text":"hello","sourceLang":"en","targetLang":"kea"}'
# expect: 429 — proves persistence across cold start
```

**Pass:** 6th request returns 429.
**Fail:** 6th request returns 200 → rate-limit state is still in-memory; the Wave 2 migration didn't land or the secrets are wrong.

---

## T-26 — 24h log monitoring

```bash
fly logs --app skrebe                          # tail live; Ctrl-C when done
fly logs --app skrebe --since 24h | grep -iE "MissingUpstashConfig|upstash.*timeout|429"
```

**Watch for over 24h:**

- ❌ `MissingUpstashConfig` errors → secrets unset/expired
- ❌ Persistent `upstash.*timeout` patterns → Upstash unreachable from `iad` (network issue)
- ⚠️ User reports of legit users hitting 60/hr burst limit → threshold too aggressive (in `rate-limit-config.ts`)
- ✅ Occasional 1-2s Upstash spikes are acceptable (network jitter)

**Acceptance:** None of the above red flags fire for 24h post-deploy.

---

## Closeout

After T-26 passes:

1. Flip T-22 through T-26 to `Status: COMPLETED` in `arkhe/specs/040-health-ratelimit/tasks.md`
2. Update wave-4-context.md's "Deferred Wave 5" table to show all PASS
3. Resume `/core:develop @arkhe/specs/040-health-ratelimit/` to enter Phase 5 summary

---

## Rollback (if T-23/T-24/T-25 fail badly)

```bash
fly releases --app skrebe                      # find the previous good release
fly deploy --image <previous-image> --app skrebe   # redeploy old image
# Old image uses in-process Map (cold-start risk returns) but won't 503 on Upstash failure
```

Or:

```bash
fly secrets unset UPSTASH_REDIS_REST_URL UPSTASH_REDIS_REST_TOKEN --app skrebe
# Will throw MissingUpstashConfig on next request — only useful if the new code mishandles missing secrets
```

If rollback needed, file an incident note in `docs/PROJECT-STATUS.md` Risk Register (re-open the two rows we closed in T-19).
