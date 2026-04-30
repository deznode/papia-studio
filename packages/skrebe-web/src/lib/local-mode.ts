// Per ADR-0012 Open Question 8: bypass auth on a developer's machine when
// PAPIA_LOCAL_MODE=1 is set, but refuse to honor it if any production-deploy
// signal (Fly.io, Vercel, or NODE_ENV=production) is also present. The
// NODE_ENV check generalizes the deny-list to any containerized platform
// (Railway, Render, Cloud Run, ECS, k8s, self-hosted Docker) since every
// production build pins NODE_ENV=production. Fail-closed: misconfigured
// production secrets cannot silently disable auth.
export function isLocalMode(): boolean {
  return (
    process.env.PAPIA_LOCAL_MODE === "1" &&
    !process.env.FLY_APP_NAME &&
    !process.env.VERCEL &&
    process.env.NODE_ENV !== "production"
  );
}
