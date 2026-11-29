// 한국관광공사 TourAPI(국문 관광정보 KorService2) 응답 → 머물전남 문서 변환과 기존 문서 짝 맞추기. 네트워크를 쓰지 않는 순수 함수만 둔다.
// 이용 조건: 텍스트는 공공데이터포털 "이용허락범위 제한 없음", 사진은 항목마다 공공누리 유형(cpyrhtDivCd)이 붙어 온다.
import { SIGUN, SITE, crawledPhoto } from "./namdo.mjs";

export const API = "https://apis.data.go.kr/B551011/KorService2";
/** 법정동 시도 코드 — 2026-07-01부터 전라남도(46)·광주(29)가 전남광주통합특별시(12)로 바뀌었다 */
export const REGION = "12";
export const SOURCE = {
  platform: "other",
  url: "https://www.data.go.kr/data/15101578/openapi.do",
  label: "한국관광공사 TourAPI",
};
const CHECK_SOURCE = "한국관광공사 TourAPI(공공데이터포털)";

/** 장소로 가져오는 콘텐츠 타입 → 종류. 39 음식점 중 분류체계 FD05(카페·찻집)는 cafe */
export const PLACE_TYPES = {
  12: "attraction",
  14: "attraction",
  28: "attraction",
  38: "shop",
  39: "restaurant",
  32: "lodging",
};

/**
 * 공공누리 유형 — 사진 주소 끝에 "#kogl1"·"#kogl3"으로 붙인다(src/shared/lib/photo.ts). 3·4유형(변경금지)은 화면에서 자르지 않는다.
 * 조각(#)은 서버로 가지 않아 이미지 요청에는 영향이 없다. 유형이 없는 사진은 조건을 몰라 쓰지 않는다
 */
const KOGL = { Type1: 1, Type3: 3 };

export const check = (today, extra = "") => ({
  state: "unverified",
  source: CHECK_SOURCE + extra,
  checkedAt: today,
});

const clean = (s) => {
  const t = String(s ?? "").trim();
  return t && t !== "-" ? t : undefined;
};

/** "20260417" → "2026-04-17" */
export const ymd = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

export function location(x) {
  const lat = Number(x.mapy);
  const lng = Number(x.mapx);
  return lat > 33 && lat < 36 && lng > 125 && lng < 128 ? { lat, lng } : null;
}

/** 대표 사진 원본 주소를 그대로 쓴다 (복사·가공하지 않는다) */
export function photoOf(x) {
  const kogl = KOGL[x.cpyrhtDivCd];
  const url = clean(x.firstimage)?.replace(/^http:/, "https:");
  if (!url || !kogl) return { photos: [] };
  return {
    photos: [`${url}#kogl${String(kogl)}`],
    photoCredit: `사진: 한국관광공사 · 공공누리 제${String(kogl)}유형`,
  };
}

/** 이름 비교용 — 공백·기호·"제N회"·연도를 뺀다 */
export const norm = (name) =>
  String(name ?? "")
    .replace(/제\s*\d+\s*회/g, "")
    .replace(/20\d{2}/g, "")
    .replace(/[\s·・,.()[\]'"’‘\-~/&]/g, "")
    .toLowerCase();

export function meters(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.asin(Math.sqrt(h)));
}

const WEEK_UNKNOWN = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };

/** 장소 목록 항목 → 공통 칸 (새 문서·기존 문서 갱신이 같이 쓴다) */
export function placeFields(x, sigun, lcls) {
  const category =
    Number(x.contenttypeid) === 39 && x.lclsSystm2 === "FD05"
      ? "cafe"
      : PLACE_TYPES[x.contenttypeid];
  return {
    name: x.title.trim(),
    sigun,
    category,
    subcategory: lcls.get(x.lclsSystm3) ?? lcls.get(x.lclsSystm2),
    address: [clean(x.addr1), clean(x.addr2)].filter(Boolean).join(" ") || undefined,
    location: location(x),
    phone: clean(x.tel),
    ...photoOf(x),
    tourapiContentId: String(x.contentid),
  };
}

export function newPlace(f, today, now) {
  return {
    ...f,
    moods: [],
    purposes: [],
    hours: { weekly: WEEK_UNKNOWN, exceptions: [] },
    facts: { parking: null, reservation: null, pets: null },
    sources: [SOURCE],
    checks: {
      location: check(today),
      hours: check(today, " · 영업시간 정보 없음"),
      info: check(today),
    },
    status: "published",
    updatedAt: now,
  };
}

export function dateRange(start, end) {
  const out = [];
  for (
    let d = new Date(`${start}T00:00:00Z`);
    d <= new Date(`${end}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1)
  )
    out.push(d.toISOString().slice(0, 10));
  return out;
}

/** 행사 목록 항목 → 공통 칸 */
export function festivalFields(x, sigun) {
  return {
    name: x.title.trim(),
    sigun,
    startDate: ymd(x.eventstartdate),
    endDate: ymd(x.eventenddate),
    address: [clean(x.addr1), clean(x.addr2)].filter(Boolean).join(" ") || undefined,
    location: location(x),
    contact: clean(x.tel),
    ...photoOf(x),
    tourapiContentId: String(x.contentid),
  };
}

export function newFestival(f, today, now) {
  return {
    ...f,
    // 날짜별 운영시간은 목록에 없다 → null(미확인): 일정에는 수동 후보로만 담긴다
    days: dateRange(f.startDate, f.endDate).map((date) => ({ date, ranges: null })),
    programs: [],
    sources: [SOURCE],
    state: "scheduled",
    checks: { schedule: check(today), location: check(today), info: check(today) },
    status: "published",
    updatedAt: now,
  };
}

// ── 기존 문서 갱신 ──

/** 스크립트가 넣은 사진인지 — 남도여행 수집 사진이나 TourAPI 원본 주소 (관리자가 올린 사진이 아니다) */
export const scriptPhoto = (url) =>
  url.startsWith("https://tong.visitkorea.or.kr/") || crawledPhoto(url);

/**
 * 사진 칸 갱신 — 관리자가 올린 사진이 있으면 그대로 두고({}), 스크립트 사진이면 TourAPI 사진으로 바꾼다.
 * TourAPI 사진이 없으면 남도여행 사진(출처 문구가 없거나 남도여행길잡이)만 지우고 시군 누리집 등 다른 출처 사진은 둔다.
 * 값이 undefined인 칸은 updateMask로 지워진다.
 */
export function photoPatch(cur, tour) {
  const photos = cur.photos ?? [];
  if (photos.some((u) => !scriptPhoto(u))) return {};
  if (tour.photos.length) return { photos: tour.photos, photoCredit: tour.photoCredit };
  const namdo = !cur.photoCredit || cur.photoCredit.includes("남도여행길잡이");
  return namdo && photos.length ? { photos: [], photoCredit: undefined } : {};
}

/** 운영자·공식 링크는 두고 남도여행·TourAPI 링크만 TourAPI 출처로 바꾼다 */
export function sourcesPatch(cur = [], extra = []) {
  const ours = (s) => s.url.startsWith(SITE) || s.url === SOURCE.url;
  const keep = cur.filter((s) => !ours(s) && !extra.some((e) => e.url === s.url));
  return [...keep, ...extra, SOURCE];
}

// ── 짝 맞추기 ──

const overlaps = (a, b, slackDays = 7) => {
  const day = 86_400_000;
  return (
    Date.parse(a.startDate) - slackDays * day <= Date.parse(b.endDate) &&
    Date.parse(b.startDate) - slackDays * day <= Date.parse(a.endDate)
  );
};

const LABEL = Object.fromEntries(Object.entries(SIGUN).map(([label, code]) => [code, label]));

/** 이름 앞의 시군 이름("구례 석주관성", "구례군 …")을 뗀 비교용 이름 */
export function key(name, sigun) {
  const n = norm(name);
  const rest = n.replace(new RegExp(`^${LABEL[sigun] ?? "\\uFFFF"}(시|군)?`), "");
  return rest.length >= 2 ? rest : n;
}

/**
 * 기존 문서와 짝을 짓는다. tourapiContentId가 같으면 바로, 아니면 같은 시군에서
 * 장소: 이름이 같고 2km 안(섬·숲·공원은 넓다, 좌표가 없으면 이름만) 또는 이름이 서로 포함되고 종류가 같고 300m 안
 * 축제: 이름이 같거나 서로 포함되고 개최 기간이 겹침(±7일)
 * 이름은 맞는데 거리·종류·기간이 어긋나면 review에 남긴다. 한 기존 문서는 한 번만 짝이 된다.
 */
export function makeMatcher(existing, kind) {
  const byContent = new Map(
    existing.filter((e) => e.tourapiContentId).map((e) => [e.tourapiContentId, e]),
  );
  const bySigun = new Map();
  for (const e of existing) bySigun.set(e.sigun, [...(bySigun.get(e.sigun) ?? []), e]);
  const used = new Set();
  const review = [];
  const match = (item) => {
    const hit = byContent.get(item.tourapiContentId);
    if (hit && !used.has(hit.id)) {
      used.add(hit.id);
      return hit;
    }
    const n = key(item.name, item.sigun);
    let best = null;
    for (const e of bySigun.get(item.sigun) ?? []) {
      if (used.has(e.id)) continue;
      const en = key(e.name, e.sigun);
      const same = en === n;
      const similar = !same && (en.includes(n) || n.includes(en));
      if (!same && !similar) continue;
      const d = item.location && e.location ? meters(item.location, e.location) : null;
      const ok =
        kind === "festival"
          ? overlaps(item, e)
          : same
            ? d === null || d <= 2000
            : item.category === e.category && d !== null && d <= 300;
      if (!ok) {
        review.push({
          contentId: item.tourapiContentId,
          name: item.name,
          existingId: e.id,
          existingName: e.name,
          meters: d ?? "",
        });
        continue;
      }
      const score = (same ? 0 : 1000) + (d ?? 500);
      if (!best || score < best.score) best = { doc: e, score };
    }
    if (!best) return null;
    used.add(best.doc.id);
    return best.doc;
  };
  return { match, used, review };
}
