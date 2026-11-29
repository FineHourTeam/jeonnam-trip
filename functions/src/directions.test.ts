import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BadRequestError,
  MAX_LEGS,
  cacheKey,
  clientKey,
  createRateLimiter,
  fetchLeg,
  getDirections,
  kstDay,
  parseDirectionsBody,
  resolveLegs,
  toLegResult,
  type DirectionsStore,
  type LegRequest,
  type LegResult,
} from "./directions.ts";

const leg: LegRequest = { from: { lat: 34.81, lng: 126.39 }, to: { lat: 34.76, lng: 127.66 } };
const creds = { clientId: "id", clientSecret: "secret" };
const now = new Date("2026-10-19T00:00:00.000Z");

const naverOk = {
  code: 0,
  message: "길찾기를 성공하였습니다.",
  route: {
    traoptimal: [
      {
        summary: { distance: 123456, duration: 5_400_001 },
        path: [
          [126.39, 34.81],
          [127.0, 34.8],
          [127.66, 34.76],
        ],
      },
    ],
  },
};

test("성공 응답: ms→분 올림, [lng,lat]→LatLng, fetchedAt", () => {
  assert.deepEqual(toLegResult(naverOk, leg, now), {
    status: "ok",
    durationMin: 91,
    distanceM: 123456,
    path: [
      { lat: 34.81, lng: 126.39 },
      { lat: 34.8, lng: 127.0 },
      { lat: 34.76, lng: 127.66 },
    ],
    fetchedAt: "2026-10-19T00:00:00.000Z",
  });
});

test("출발지=도착지(code 1)는 0분 성공", () => {
  const r = toLegResult({ code: 1 }, leg, now);
  assert.equal(r.status, "ok");
  assert.equal(r.status === "ok" && r.durationMin, 0);
});

test("네이버 실패 코드·깨진 응답은 해요체 사유로 failed", () => {
  for (const json of [
    { code: 2 },
    { code: 3 },
    { code: 5 },
    { code: 99 },
    { code: 0 },
    null,
    "x",
  ]) {
    const r = toLegResult(json, leg, now);
    assert.equal(r.status, "failed");
    assert.match(r.status === "failed" ? r.reason : "", /요\./);
  }
});

const mockFetch = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

test("fetchLeg: 인증 헤더와 start/goal(lng,lat)을 보낸다", async () => {
  let seen: { url: string; headers: Record<string, string> } | undefined;
  const spy = (async (url: URL, init: RequestInit) => {
    seen = { url: url.toString(), headers: init.headers as Record<string, string> };
    return new Response(JSON.stringify(naverOk));
  }) as unknown as typeof fetch;
  const r = await fetchLeg(leg, creds, spy);
  assert.equal(r.status, "ok");
  assert.match(seen!.url, /start=126\.39%2C34\.81&goal=127\.66%2C34\.76/);
  assert.equal(seen!.headers["x-ncp-apigw-api-key-id"], "id");
  assert.equal(seen!.headers["x-ncp-apigw-api-key"], "secret");
});

test("fetchLeg: HTTP 400에 실린 결과 코드도 변환한다", async () => {
  const same = await fetchLeg(leg, creds, mockFetch(400, { error: { errorCode: 400, code: 1 } }));
  assert.equal(same.status === "ok" && same.durationMin, 0);
  const offRoad = await fetchLeg(
    leg,
    creds,
    mockFetch(400, { error: { errorCode: 400, code: 2 } }),
  );
  assert.match(offRoad.status === "failed" ? offRoad.reason : "", /도로에서 멀어/);
});

test("fetchLeg: HTTP 오류·네트워크 오류·타임아웃은 throw 없이 failed", async () => {
  assert.equal(
    (await fetchLeg(leg, creds, mockFetch(401, { error: { errorCode: "200" } }))).status,
    "failed",
  );
  const boom = (async () => {
    throw new TypeError("network");
  }) as unknown as typeof fetch;
  assert.equal((await fetchLeg(leg, creds, boom)).status, "failed");
  const slow = (async () => {
    throw new DOMException("timeout", "TimeoutError");
  }) as unknown as typeof fetch;
  const r = await fetchLeg(leg, creds, slow);
  assert.match(r.status === "failed" ? r.reason : "", /오래 걸려/);
});

test("getDirections: 구간 순서 유지, 한 구간 실패가 전체를 막지 않는다", async () => {
  let n = 0;
  const flaky = (async () => {
    n++;
    return n === 2 ? new Response("{}", { status: 500 }) : new Response(JSON.stringify(naverOk));
  }) as unknown as typeof fetch;
  const res = await getDirections({ legs: [leg, leg, leg] }, creds, flaky);
  assert.deepEqual(
    res.legs.map((l) => l.status),
    ["ok", "failed", "ok"],
  );
});

test("parseDirectionsBody: 정상 입력 통과, departAt 유지", () => {
  const body = parseDirectionsBody({
    legs: [{ ...leg, departAt: "2026-10-20T09:00:00+09:00", extra: 1 }],
  });
  assert.deepEqual(body, { legs: [{ ...leg, departAt: "2026-10-20T09:00:00+09:00" }] });
});

test("parseDirectionsBody: 잘못된 입력은 BadRequestError", () => {
  const tooMany = { legs: Array.from({ length: MAX_LEGS + 1 }, () => leg) };
  for (const bad of [
    null,
    {},
    { legs: [] },
    tooMany,
    { legs: [null] },
    { legs: [{ from: leg.from }] },
    { legs: [{ from: { lat: "34", lng: 126 }, to: leg.to }] },
    { legs: [{ from: { lat: 37.5, lng: 200 }, to: leg.to }] },
    { legs: [{ from: { lat: Number.NaN, lng: 126 }, to: leg.to }] },
  ]) {
    assert.throws(() => parseDirectionsBody(bad), BadRequestError, JSON.stringify(bad));
  }
});

test("createRateLimiter: 분당·일일 구간 수를 넘으면 429, 1분이 지나면 다시 통과", () => {
  const limit = createRateLimiter(3, 5);
  const t0 = Date.UTC(2026, 10, 29, 3, 0, 0);
  assert.equal(limit("1.1.1.1", 2, t0), null);
  assert.equal(limit("1.1.1.1", 1, t0), null);
  const perMinute = limit("1.1.1.1", 1, t0 + 1_000);
  assert.equal(perMinute?.status, 429);
  assert.match(perMinute?.error ?? "", /1분 뒤/);
  assert.equal(limit("2.2.2.2", 1, t0), null, "다른 IP는 따로 센다");
  assert.equal(limit("1.1.1.1", 2, t0 + 60_000), null);
  const perDay = limit("1.1.1.1", 1, t0 + 120_000);
  assert.equal(perDay?.status, 429);
  assert.match(perDay?.error ?? "", /내일/);
  // 한국 자정(UTC 15시)이 지나면 일일 한도가 초기화된다
  assert.equal(limit("1.1.1.1", 1, Date.UTC(2026, 10, 29, 15, 0, 1)), null);
});

test("kstDay: 한국 날짜 기준", () => {
  assert.equal(kstDay(Date.UTC(2026, 10, 29, 14, 59)), "2026-11-29");
  assert.equal(kstDay(Date.UTC(2026, 10, 29, 15, 0)), "2026-11-30");
});

test("clientKey: fastly-client-ip 우선, 없으면 x-forwarded-for 첫 값", () => {
  assert.equal(
    clientKey({ "fastly-client-ip": "9.9.9.9", "x-forwarded-for": "1.1.1.1" }),
    "9.9.9.9",
  );
  assert.equal(clientKey({ "x-forwarded-for": "1.1.1.1, 10.0.0.1" }), "1.1.1.1");
  assert.equal(clientKey({}), "unknown");
});

test("cacheKey: 약 10m 안의 좌표는 같은 키, 방향이 바뀌면 다른 키", () => {
  const near: LegRequest = { from: { lat: 34.810001, lng: 126.39 }, to: leg.to };
  assert.equal(cacheKey(leg), cacheKey(near));
  assert.notEqual(cacheKey(leg), cacheKey({ from: leg.to, to: leg.from }));
});

function memoryStore() {
  const cache = new Map<string, LegResult>();
  const usage = new Map<string, number>();
  const store: DirectionsStore = {
    readCache: (keys) => Promise.resolve(keys.map((k) => cache.get(k))),
    writeCache: (entries) => {
      for (const e of entries) cache.set(e.key, e.leg);
      return Promise.resolve();
    },
    usedOn: (day) => Promise.resolve(usage.get(day) ?? 0),
    addUsage: (day, n) => {
      usage.set(day, (usage.get(day) ?? 0) + n);
      return Promise.resolve();
    },
  };
  return { store, cache, usage };
}

const OK: LegResult = {
  status: "ok",
  durationMin: 5,
  distanceM: 3000,
  path: [leg.from, leg.to],
  fetchedAt: "t",
};
const NOW = Date.UTC(2026, 10, 29, 3, 0, 0);

function countingFetch(result: LegResult) {
  const calls: LegRequest[] = [];
  const fetchMany = (legs: LegRequest[]) => {
    calls.push(...legs);
    return Promise.resolve(legs.map(() => result));
  };
  return { calls, fetchMany };
}

test("resolveLegs: 같은 좌표 쌍은 캐시를 쓰고 네이버를 다시 부르지 않는다", async () => {
  const { store, usage } = memoryStore();
  const { calls, fetchMany } = countingFetch(OK);
  assert.deepEqual(await resolveLegs([leg], store, fetchMany, NOW), [OK]);
  assert.deepEqual(await resolveLegs([leg], store, fetchMany, NOW), [OK]);
  assert.equal(calls.length, 1);
  assert.equal(usage.get(kstDay(NOW)), 1, "캐시 적중은 하루 상한에 세지 않는다");
});

test("resolveLegs: 실패 결과는 캐시하지 않는다", async () => {
  const { store, cache } = memoryStore();
  await resolveLegs([leg], store, countingFetch({ status: "failed", reason: "x" }).fetchMany, NOW);
  assert.equal(cache.size, 0);
});

test("resolveLegs: 하루 상한을 넘으면 네이버를 부르지 않고 429, 캐시에 있는 구간은 그대로", async () => {
  const { store } = memoryStore();
  const { calls, fetchMany } = countingFetch(OK);
  await resolveLegs([leg], store, fetchMany, NOW, 1);
  const over = await resolveLegs([{ from: leg.to, to: leg.from }], store, fetchMany, NOW, 1);
  assert.ok(!Array.isArray(over));
  assert.equal(over.status, 429);
  assert.equal(calls.length, 1);
  assert.deepEqual(await resolveLegs([leg], store, fetchMany, NOW, 1), [OK]);
});
