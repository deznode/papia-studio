# ADR-0009: Shared IPv4 on Fly.io for Initial Deployment

## Status

Accepted

## Context

Papia Studio deploys Skrebe to Fly.io at `papia.studio`. The DNS configuration uses two IP records:

- **AAAA record**: A dedicated IPv6 address (`2a09:8280:1::d7:6831:0`) — static and stable.
- **A record**: A shared IPv4 address (`66.241.124.113`) — provided by Fly.io at no cost but not guaranteed to be permanent.

Fly.io offers dedicated IPv4 addresses for $2/month, which would guarantee the address never changes. With a shared IPv4, if Fly.io reassigns the IP, the A record would become stale and IPv4-only clients would lose connectivity until DNS is updated manually.

## Decision

Use the **shared IPv4 address** for the initial deployment. Accept the small risk of IP reassignment in exchange for zero additional cost during the early/low-traffic phase.

Mitigations:

- The dedicated IPv6 address ensures connectivity for IPv6-capable clients regardless.
- Fly.io health checks (`/api/health`) will catch any routing issues quickly.
- The DNS A record can be updated manually on Namecheap if the IP changes.

## Consequences

### Positive

- Zero additional infrastructure cost during early deployment
- Simpler setup — no extra Fly.io IP allocation needed

### Negative

- Risk of brief downtime for IPv4-only clients if Fly.io reassigns the shared IP
- Requires manual DNS update on Namecheap if the IP changes
- No automatic notification when a shared IP changes

### Neutral

- Can upgrade to a dedicated IPv4 ($2/month) at any time with `fly ips allocate-v4 --app skrebe`
- Most modern clients and networks support IPv6, reducing the practical impact
