# ADR-0010: skrebe.app Domain as 301 Redirect to papia.studio

## Status

Accepted

## Context

The `skrebe.app` domain was purchased on Namecheap to give the Skrebe translation editor a product-specific identity. The suite domain `papia.studio` serves all products (Skrebe editor, Papia ASR, dictionary browser), but "skrebe.app" is a cleaner, more memorable URL for the editor specifically.

Two approaches were considered:

1. **True multi-domain**: Both `skrebe.app` and `papia.studio` serve the app independently with shared authentication.
2. **301 redirect**: `skrebe.app` redirects all traffic to `papia.studio`, preserving paths and query strings.

True multi-domain requires Clerk's satellite domain feature (Pro plan, $25/month) to share authentication cookies across domains, plus additional CSP header configuration and domain-aware middleware routing. This complexity is not justified at the current stage.

## Decision

Use `skrebe.app` as a **301 redirect** to `papia.studio`. Both domains point to the same Fly.io app (same IPs as ADR-0009), but Next.js middleware intercepts requests to `skrebe.app` and issues a permanent redirect before Clerk auth runs.

Implementation:

- Fly.io TLS certificates provisioned for `skrebe.app` and `www.skrebe.app`
- DNS A/AAAA records on Namecheap point to the same Fly.io shared IPv4 / dedicated IPv6
- Next.js middleware checks the `Host` header and redirects before Clerk middleware processes the request

## Consequences

### Positive

- Reserves the `skrebe.app` domain for future product-specific branding
- Zero additional infrastructure cost (no Clerk upgrade, no extra Fly.io apps)
- 301 redirects pass SEO authority to `papia.studio`
- Simple implementation — a few lines of middleware code

### Negative

- Users cannot use `skrebe.app` directly (always redirected)
- Two sets of DNS records to maintain on Namecheap

### Neutral

- Can upgrade to true multi-domain (Clerk satellite) when user growth justifies the $25/month cost
- ASR remains accessible only via `papia.studio/papia` — no separate domain planned

## References

- [ADR-0009: Shared IPv4 on Fly.io](0009-shared-ipv4-fly-io.md) — IP addresses and DNS strategy for the Fly.io deployment
- [Skrebe deep-link contract](../skrebe/20-architecture/deep-link-contract.md) — the URL path shape inside the domain
