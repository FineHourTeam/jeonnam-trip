import { afterEach, expect, test, vi } from "vitest";
import {
  DirectionsLimitError,
  DirectionsUnavailableError,
  fetchDrivingLeg,
} from "./directions-api";

const LEG = { from: { lat: 34.95, lng: 127.49 }, to: { lat: 34.93, lng: 127.5 } };

afterEach(() => {
  vi.unstubAllGlobals();
});

test("429는 서버가 준 원인·다음 행동 문구를 담은 DirectionsLimitError", async () => {
  const msg = "짧은 시간에 경로를 너무 많이 조회했어요. 1분 뒤에 다시 시도해 주세요.";
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ error: msg }, { status: 429 }))),
  );
  const err = await fetchDrivingLeg(LEG).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(DirectionsLimitError);
  expect((err as Error).message).toBe(msg);
});

test("429 본문이 깨져도 기본 안내 문구, 다른 오류는 DirectionsUnavailableError", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response("x", { status: 429 }))),
  );
  await expect(fetchDrivingLeg(LEG)).rejects.toThrow("잠시 후 다시 시도해 주세요.");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response("x", { status: 500 }))),
  );
  await expect(fetchDrivingLeg(LEG)).rejects.toBeInstanceOf(DirectionsUnavailableError);
});
