import type { NextConfig } from "next";
import path from "path";
import createNextIntlPlugin from "next-intl/plugin";

const isDev = process.env.NODE_ENV !== "production";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://clerk.papia.studio https://*.clerk.accounts.dev https://*.clerk.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://lh3.googleusercontent.com https://img.clerk.com",
  "font-src 'self'",
  // `http://127.0.0.1:8000` is the managed localhost ASR sidecar reached from the
  // desktop shell (ADR-0027 §3). Unconditional: the shell loads the production build,
  // so the loopback origin must be allowed in prod output too. `localhost` ≠ `127.0.0.1`
  // as CSP origins, so this is additive to the dev-only `http://localhost:*` below.
  `connect-src 'self' https://clerk.papia.studio https://*.clerk.accounts.dev https://*.clerk.com https://clerk-telemetry.com https://*.clerk-telemetry.com https://*.modal.run https://raw.githubusercontent.com http://127.0.0.1:8000${isDev ? " ws://localhost:* http://localhost:*" : ""}`,
  "worker-src 'self' blob:",
  "frame-src https://challenges.cloudflare.com https://clerk.papia.studio https://*.clerk.accounts.dev https://*.clerk.com",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
];

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  // @swc/helpers >= 0.5.23 (pinned by next@16.3) adds a `module-sync` export
  // condition, so Node >= 20.19 `require()`s its ESM files at runtime. The
  // standalone tracer only copies the CJS files, and the server crashes on
  // boot with "Cannot find module .../@swc/helpers/esm/...". Copy the ESM
  // build too. Paths are relative to this package.
  outputFileTracingIncludes: {
    "/**": [
      "../../node_modules/.pnpm/@swc+helpers@*/node_modules/@swc/helpers/esm/**",
    ],
  },
  allowedDevOrigins: ["192.168.2.56"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspDirectives.join("; "),
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()",
          },
        ],
      },
    ];
  },
};

/* Wraps, never rewrites: the CSP array above is load-bearing (Clerk origins and
   the `127.0.0.1:8000` sidecar origin from ADR-0027 §3), so the plugin is applied
   to the finished config rather than the config being restructured around it. */
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
