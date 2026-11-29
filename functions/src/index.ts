// HTTP 함수 `api` — Hosting rewrite(/api/**)로 같은 오리진에서 호출된다.
// 경로: Hosting 경유 /api/directions, 에뮬레이터·직접 호출 /directions (함수 이름 뒤 경로).
// `authKakao` — /api/auth/kakao. 카카오 시크릿이 없어도 경로 API 배포가 막히지 않게 함수를 나눈다.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { Timestamp } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { logger } from "firebase-functions/logger";
import {
  BadRequestError,
  CACHE_TTL_MS,
  MAX_BODY_BYTES,
  clientKey,
  createRateLimiter,
  getDirections,
  parseDirectionsBody,
  resolveLegs,
  type DirectionsStore,
  type LegResult,
} from "./directions.ts";
import {
  KakaoAuthError,
  MAX_BODY_BYTES as MAX_KAKAO_BODY_BYTES,
  signInWithKakaoCode,
  type KakaoUserStore,
} from "./kakao-auth.ts";

initializeApp();

const naverClientId = defineString("NAVER_MAP_CLIENT_ID");
const naverClientSecret = defineSecret("NAVER_MAP_CLIENT_SECRET");
const kakaoRestApiKey = defineString("KAKAO_REST_API_KEY");
const kakaoClientSecret = defineSecret("KAKAO_CLIENT_SECRET");

// 서버 전용 컬렉션 — firestore.rules에 match가 없어 클라이언트는 읽고 쓸 수 없다 (Admin SDK만).
// directionsCache는 expiresAt으로 만료를 판단하고, 지우기는 Firestore TTL 정책에 맡긴다 (운영가이드 § 10).
// firebase-admin/firestore는 불러오는 데 몇 초가 걸려 배포 분석(10초 제한)을 넘길 수 있다 — 첫 경로 요청 때 불러온다
let firestoreModule: Promise<typeof import("firebase-admin/firestore")> | null = null;
async function firestore() {
  const m = await (firestoreModule ??= import("firebase-admin/firestore"));
  const db = m.getFirestore();
  return {
    m,
    db,
    cacheCol: db.collection("directionsCache"),
    usageDoc: (day: string) => db.collection("apiUsage").doc(`directions-${day}`),
  };
}
// 경로 좌표가 아주 길면 문서 상한(1MiB)에 걸리므로 캐시하지 않는다
const MAX_CACHED_JSON = 500_000;

const directionsStore: DirectionsStore = {
  async readCache(keys) {
    const { db, cacheCol } = await firestore();
    const snaps = await db.getAll(...keys.map((k) => cacheCol.doc(k)));
    const now = Date.now();
    return snaps.map((s) => {
      const expiresAt = s.get("expiresAt") as Timestamp | undefined;
      const json = s.get("leg") as string | undefined;
      return expiresAt && expiresAt.toMillis() > now && json
        ? (JSON.parse(json) as LegResult)
        : undefined;
    });
  },
  async writeCache(entries) {
    const { m, db, cacheCol } = await firestore();
    const batch = db.batch();
    const expiresAt = m.Timestamp.fromMillis(Date.now() + CACHE_TTL_MS);
    for (const e of entries) {
      const json = JSON.stringify(e.leg);
      if (json.length <= MAX_CACHED_JSON) batch.set(cacheCol.doc(e.key), { leg: json, expiresAt });
    }
    // 캐시 저장 실패는 응답을 막지 않는다 — 다음 요청이 다시 부를 뿐이다
    await batch.commit().catch((err: unknown) => {
      logger.warn("directions cache write failed", err instanceof Error ? err.message : err);
    });
  },
  async usedOn(day) {
    const { usageDoc } = await firestore();
    return ((await usageDoc(day).get()).get("naverCalls") as number | undefined) ?? 0;
  },
  async addUsage(day, n) {
    const { m, usageDoc } = await firestore();
    await usageDoc(day).set({ naverCalls: m.FieldValue.increment(n) }, { merge: true });
  },
};

const limitDirections = createRateLimiter();

export const api = onRequest(
  {
    region: "asia-northeast3",
    secrets: [naverClientSecret],
    timeoutSeconds: 60,
    maxInstances: 10,
  },
  async (req, res) => {
    if (!/^(\/api)?\/directions\/?$/.test(req.path)) {
      res.status(404).json({ error: "찾는 API가 없어요." });
      return;
    }
    if (req.method !== "POST") {
      res.set("Allow", "POST").status(405).json({ error: "POST 요청만 받아요." });
      return;
    }
    if (req.rawBody.length > MAX_BODY_BYTES) {
      res.status(413).json({ error: "요청 본문이 너무 커요." });
      return;
    }
    try {
      const body = parseDirectionsBody(req.body);
      const now = Date.now();
      const creds = { clientId: naverClientId.value(), clientSecret: naverClientSecret.value() };
      const result =
        limitDirections(clientKey(req.headers), body.legs.length, now) ??
        (await resolveLegs(
          body.legs,
          directionsStore,
          async (legs) => (await getDirections({ legs }, creds)).legs,
          now,
        ).catch(async (err: unknown) => {
          // Firestore(캐시·사용량)가 안 되면 경로는 그대로 조회한다. 네이버 호출 전에만 실패하므로 두 번 부르지 않는다.
          // ponytail: 이때는 하루 상한이 빠진다 — 네이버 콘솔 일 한도가 마지막 상한이다 (운영가이드 § 10)
          logger.error("directions store failed", err instanceof Error ? err.message : err);
          return (await getDirections(body, creds)).legs;
        }));
      if (!Array.isArray(result)) {
        res
          .set("Retry-After", String(result.retryAfterSec))
          .status(429)
          .json({ error: result.error });
        return;
      }
      res.json({ legs: result });
    } catch (err) {
      if (err instanceof BadRequestError) {
        res.status(400).json({ error: err.message });
        return;
      }
      logger.error("directions failed", err instanceof Error ? err.message : err);
      res.status(500).json({ error: "경로를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." });
    }
  },
);

// 커스텀 토큰은 런타임 서비스 계정이 iam.serviceAccounts.signBlob으로 서명한다. 기본 Compute 계정에는 이 권한이 없어서,
// 프로젝트에 '서비스 계정 토큰 생성자' 역할이 이미 있는 Firebase Admin SDK 계정으로 authKakao를 실행한다.
const KAKAO_RUNTIME_SA = "firebase-adminsdk-fbsvc@jeonnam-trip.iam.gserviceaccount.com";
const kakaoUsers: KakaoUserStore = {
  async upsert(uid, profile) {
    const auth = getAuth();
    try {
      // null은 값을 지운다 — 카카오에서 닉네임을 비우면 여기서도 비운다
      await auth.updateUser(uid, { displayName: profile.nickname });
    } catch (err) {
      if ((err as { code?: string }).code !== "auth/user-not-found") throw err;
      await auth.createUser({ uid, displayName: profile.nickname ?? undefined });
    }
  },
  createCustomToken: (uid) => getAuth().createCustomToken(uid),
};

export const authKakao = onRequest(
  {
    region: "asia-northeast3",
    serviceAccount: KAKAO_RUNTIME_SA,
    secrets: [kakaoClientSecret],
    timeoutSeconds: 30,
    maxInstances: 5,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.set("Allow", "POST").status(405).json({ error: "POST 요청만 받아요." });
      return;
    }
    if (req.rawBody.length > MAX_KAKAO_BODY_BYTES) {
      res.status(413).json({ error: "요청 본문이 너무 커요." });
      return;
    }
    try {
      const result = await signInWithKakaoCode(
        req.body,
        {
          restApiKey: kakaoRestApiKey.value(),
          clientSecret: kakaoClientSecret.value(),
        },
        kakaoUsers,
      );
      res.set("Cache-Control", "no-store").json(result);
    } catch (err) {
      if (err instanceof KakaoAuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      logger.error("kakao sign-in failed", err instanceof Error ? err.message : err);
      res
        .status(500)
        .json({ error: "카카오 로그인을 지금은 쓸 수 없어요. 잠시 후 다시 시도해 주세요." });
    }
  },
);
