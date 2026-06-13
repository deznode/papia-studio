import { afterEach, describe, expect, it, vi } from "vitest";
import { authedHealth, httpHealth, probePort } from "./probe";

afterEach(() => vi.unstubAllGlobals());

/** Stub the global fetch with a per-call implementation. */
function stubFetch(impl: () => Promise<unknown>): void {
  vi.stubGlobal("fetch", vi.fn(impl));
}

function res(init: { ok: boolean; status?: number; body?: unknown }) {
  return {
    ok: init.ok,
    status: init.status ?? (init.ok ? 200 : 500),
    json: async () => init.body ?? {},
  };
}

describe("httpHealth", () => {
  it("true on contentless 200 {status:ok}", async () => {
    stubFetch(async () => res({ ok: true, body: { status: "ok" } }));
    expect(await httpHealth()).toBe(true);
  });

  it("false on a non-200", async () => {
    stubFetch(async () => res({ ok: false, status: 503 }));
    expect(await httpHealth()).toBe(false);
  });

  it("false on connection refused", async () => {
    stubFetch(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await httpHealth()).toBe(false);
  });

  it("false on a non-Papia 200 body", async () => {
    stubFetch(async () => res({ ok: true, body: { hello: "world" } }));
    expect(await httpHealth()).toBe(false);
  });
});

describe("probePort", () => {
  it("'papia' on the liveness shape", async () => {
    stubFetch(async () => res({ ok: true, body: { status: "ok" } }));
    expect(await probePort()).toBe("papia");
  });

  it("'foreign' on a listening non-Papia response", async () => {
    stubFetch(async () => res({ ok: false, status: 404 }));
    expect(await probePort()).toBe("foreign");
  });

  it("'foreign' on a timeout (AbortError)", async () => {
    stubFetch(async () => {
      const err = new Error("timed out");
      err.name = "AbortError";
      throw err;
    });
    expect(await probePort()).toBe("foreign");
  });

  it("'free' on connection refused", async () => {
    stubFetch(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await probePort()).toBe("free");
  });
});

describe("authedHealth", () => {
  it("'managed' when our token is accepted (200)", async () => {
    stubFetch(async () => res({ ok: true }));
    expect(await authedHealth("tok")).toBe("managed");
  });

  it("'unmanaged' on 401 (alive but not ours)", async () => {
    stubFetch(async () => res({ ok: false, status: 401 }));
    expect(await authedHealth("tok")).toBe("unmanaged");
  });

  it("'unmanaged' on 503 (boot-guard, no token configured)", async () => {
    stubFetch(async () => res({ ok: false, status: 503 }));
    expect(await authedHealth("tok")).toBe("unmanaged");
  });

  it("'down' on network failure", async () => {
    stubFetch(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await authedHealth("tok")).toBe("down");
  });
});
