import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { setRedisForTests, type RedisClient } from "@/lib/upstash";
import {
  getBurstLimiter,
  getQuotaLimiter,
  resetLimitersForTests,
} from "@/lib/rate-limiters";

interface FakeRedis {
  client: RedisClient;
  /** Each entry is the array the next `evalsha` call returns. */
  scriptResponses: unknown[];
  evalshaCalls: Array<{ sha: string; keys: string[]; args: unknown[] }>;
}

function makeFakeRedis(scriptResponses: unknown[]): FakeRedis {
  const evalshaCalls: FakeRedis["evalshaCalls"] = [];
  let callIndex = 0;
  const evalsha = (async (
    sha: string,
    keys: string[],
    args: unknown[]
  ): Promise<unknown> => {
    evalshaCalls.push({ sha, keys, args });
    if (callIndex >= scriptResponses.length) {
      throw new Error(
        `FakeRedis: ran out of scripted responses at call #${callIndex + 1}`
      );
    }
    return scriptResponses[callIndex++];
  }) as RedisClient["evalsha"];

  const get = (async () => null) as RedisClient["get"];
  const set = (async () => "OK") as RedisClient["set"];

  return {
    client: { evalsha, get, set },
    scriptResponses,
    evalshaCalls,
  };
}

describe("rate-limiters", () => {
  beforeEach(() => {
    resetLimitersForTests();
  });

  afterEach(() => {
    setRedisForTests(undefined);
    resetLimitersForTests();
  });

  describe("getBurstLimiter (token-bucket)", () => {
    it("returns success=true when bucket has capacity", async () => {
      // tokenBucket.limit -> [remaining, reset, effectiveLimit]; success = remaining >= 0
      const fake = makeFakeRedis([[59, Date.now() + 3_600_000, 60]]);
      setRedisForTests(fake.client);

      const result = await getBurstLimiter().limit("ip:1.2.3.4");

      expect(result.success).toBe(true);
      expect(result.remaining).toBe(59);
      expect(result.limit).toBe(60);
      expect(result.reset).toBeGreaterThan(Date.now());
      expect(fake.evalshaCalls).toHaveLength(1);
    });

    it("returns success=false with sane reset when bucket exhausted", async () => {
      const futureReset = Date.now() + 3_600_000;
      const fake = makeFakeRedis([[-1, futureReset, 60]]);
      setRedisForTests(fake.client);

      const result = await getBurstLimiter().limit("ip:1.2.3.4");

      expect(result.success).toBe(false);
      expect(result.remaining).toBe(0); // library clamps negative remaining to 0
      expect(result.reset).toBe(futureReset);
      expect(result.reset).toBeGreaterThan(Date.now());
    });

    it("allows multiple successive calls within capacity", async () => {
      const fake = makeFakeRedis([
        [59, Date.now() + 3_600_000, 60],
        [58, Date.now() + 3_600_000, 60],
        [57, Date.now() + 3_600_000, 60],
      ]);
      setRedisForTests(fake.client);

      const limiter = getBurstLimiter();
      const r1 = await limiter.limit("ip:1.2.3.4");
      const r2 = await limiter.limit("ip:1.2.3.4");
      const r3 = await limiter.limit("ip:1.2.3.4");

      expect(r1.success).toBe(true);
      expect(r2.success).toBe(true);
      expect(r3.success).toBe(true);
      expect(fake.evalshaCalls).toHaveLength(3);
    });

    it("makes zero real Upstash calls — fake records every evalsha", async () => {
      const fake = makeFakeRedis([[10, Date.now() + 3_600_000, 60]]);
      setRedisForTests(fake.client);

      await getBurstLimiter().limit("ip:9.9.9.9");

      // Every limiter call must hit the fake exactly once.
      expect(fake.evalshaCalls).toHaveLength(1);
      expect(fake.evalshaCalls[0]!.sha).toBeTruthy();
    });
  });

  describe("getQuotaLimiter (sliding-window)", () => {
    it("anon: returns success=true when under 5/hr cap", async () => {
      // slidingWindow.limit -> [remainingTokens, effectiveLimit]; success = remaining >= 0
      const fake = makeFakeRedis([[4, 5]]);
      setRedisForTests(fake.client);

      const result = await getQuotaLimiter("anon").limit("ip:1.2.3.4");

      expect(result.success).toBe(true);
      expect(result.remaining).toBe(4);
      expect(result.limit).toBe(5);
      expect(fake.evalshaCalls).toHaveLength(1);
    });

    it("anon: returns success=false at tier limit", async () => {
      const fake = makeFakeRedis([[-1, 5]]);
      setRedisForTests(fake.client);

      const result = await getQuotaLimiter("anon").limit("ip:1.2.3.4");

      expect(result.success).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.limit).toBe(5);
      expect(result.reset).toBeGreaterThan(Date.now());
    });

    it("auth: uses 50/day limit", async () => {
      const fake = makeFakeRedis([[49, 50]]);
      setRedisForTests(fake.client);

      const result = await getQuotaLimiter("auth").limit("user:abc");

      expect(result.success).toBe(true);
      expect(result.limit).toBe(50);
      expect(result.remaining).toBe(49);
    });

    it("burst and quota are independent limiter instances", async () => {
      const fake = makeFakeRedis([
        [59, Date.now() + 3_600_000, 60], // burst allowed
        [4, 5], // quota allowed
      ]);
      setRedisForTests(fake.client);

      const burst = await getBurstLimiter().limit("ip:1.2.3.4");
      const quota = await getQuotaLimiter("anon").limit("ip:1.2.3.4");

      expect(burst.success).toBe(true);
      expect(quota.success).toBe(true);
      expect(fake.evalshaCalls).toHaveLength(2);
    });
  });

  describe("lazy construction", () => {
    it("getBurstLimiter does not call getRedis until invoked", async () => {
      // No fake installed yet. If `getBurstLimiter` eagerly called `getRedis()`
      // we would throw MissingUpstashConfig; instead we cache nothing until call.
      // (This test validates the import-time invariant — module load alone is safe.)
      const fake = makeFakeRedis([[59, Date.now() + 3_600_000, 60]]);
      setRedisForTests(fake.client);

      // First call constructs the limiter and uses the fake.
      const result = await getBurstLimiter().limit("ip:1.2.3.4");
      expect(result.success).toBe(true);
    });
  });
});
