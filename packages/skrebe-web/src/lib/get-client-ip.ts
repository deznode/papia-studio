import type { NextRequest } from "next/server";

function isPrivateIp(ip: string): boolean {
  if (
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("127.") ||
    ip === "::1"
  ) {
    return true;
  }
  // 172.16.0.0 – 172.31.255.255: check second octet range (not prefix match,
  // to avoid false positives like 172.160.x.x)
  const match = ip.match(/^172\.(\d+)\./);
  if (match) {
    const octet = parseInt(match[1]!, 10);
    return octet >= 16 && octet <= 31;
  }
  return false;
}

export function getClientIp(request: NextRequest): string {
  // Fly.io sets fly-client-ip (not client-spoofable)
  const flyClientIp = request.headers.get("fly-client-ip");
  if (flyClientIp) return flyClientIp.trim();

  // Fallback: rightmost non-private IP from X-Forwarded-For
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const ips = xff.split(",").map((ip) => ip.trim());
    // Iterate from right (most trusted) to left (client-controlled)
    for (let i = ips.length - 1; i >= 0; i--) {
      const ip = ips[i]!;
      if (ip && !isPrivateIp(ip)) return ip;
    }
  }

  return "unknown";
}
