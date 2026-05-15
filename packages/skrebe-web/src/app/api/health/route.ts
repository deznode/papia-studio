import { NextResponse } from "next/server";

// Shallow on purpose — this is what Fly's [[http_service.checks]] polls.
// A deep probe here (Redis, Clerk, Gemini) would take the machine out of
// rotation on transient downstream blips. Deep checks live at /api/health/deep
// and are off-band (manual ops curl + future external monitoring).
// See docs/30-research/fly-redis-rate-limit-2026.md and
// https://fly.io/docs/reference/health-checks/ for the rationale.
export function GET() {
  return NextResponse.json({
    status: "ok",
    uptime_seconds: Math.floor(process.uptime()),
  });
}
