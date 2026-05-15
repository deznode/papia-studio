import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";

import { getClientIp } from "./get-client-ip";

describe("getClientIp", () => {
  function makeRequest(headers: Record<string, string>): NextRequest {
    return new NextRequest("http://localhost:3001/test", { headers });
  }

  it("returns fly-client-ip when present", () => {
    const req = makeRequest({ "fly-client-ip": "203.0.113.1" });
    expect(getClientIp(req)).toBe("203.0.113.1");
  });

  it("trims fly-client-ip whitespace", () => {
    const req = makeRequest({ "fly-client-ip": "  203.0.113.2  " });
    expect(getClientIp(req)).toBe("203.0.113.2");
  });

  it("prefers fly-client-ip over x-forwarded-for", () => {
    const req = makeRequest({
      "fly-client-ip": "203.0.113.1",
      "x-forwarded-for": "198.51.100.1",
    });
    expect(getClientIp(req)).toBe("203.0.113.1");
  });

  it("returns rightmost non-private IP from x-forwarded-for", () => {
    const req = makeRequest({
      "x-forwarded-for": "198.51.100.1, 10.0.0.1, 203.0.113.5",
    });
    expect(getClientIp(req)).toBe("203.0.113.5");
  });

  it("skips private 10.x IPs in x-forwarded-for", () => {
    const req = makeRequest({
      "x-forwarded-for": "198.51.100.1, 10.0.0.1",
    });
    expect(getClientIp(req)).toBe("198.51.100.1");
  });

  it("skips private 192.168.x IPs in x-forwarded-for", () => {
    const req = makeRequest({
      "x-forwarded-for": "203.0.113.1, 192.168.1.1",
    });
    expect(getClientIp(req)).toBe("203.0.113.1");
  });

  it("skips private 172.16-31.x IPs in x-forwarded-for", () => {
    const req = makeRequest({
      "x-forwarded-for": "203.0.113.1, 172.16.0.1",
    });
    expect(getClientIp(req)).toBe("203.0.113.1");
  });

  it("does not treat 172.32.x as private", () => {
    const req = makeRequest({
      "x-forwarded-for": "172.32.0.1",
    });
    expect(getClientIp(req)).toBe("172.32.0.1");
  });

  it("skips ::1 loopback in x-forwarded-for", () => {
    const req = makeRequest({
      "x-forwarded-for": "198.51.100.1, ::1",
    });
    expect(getClientIp(req)).toBe("198.51.100.1");
  });

  it("skips 127.x loopback in x-forwarded-for", () => {
    const req = makeRequest({
      "x-forwarded-for": "198.51.100.1, 127.0.0.1",
    });
    expect(getClientIp(req)).toBe("198.51.100.1");
  });

  it("returns unknown when no headers present", () => {
    const req = makeRequest({});
    expect(getClientIp(req)).toBe("unknown");
  });

  it("returns unknown when all IPs are private", () => {
    const req = makeRequest({
      "x-forwarded-for": "10.0.0.1, 192.168.0.1, 127.0.0.1",
    });
    expect(getClientIp(req)).toBe("unknown");
  });
});
