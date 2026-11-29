// 한국관광공사 TourAPI(국문 관광정보 KorService2) → 운영 Firestore `places`·`festivals`. 남도여행길잡이 수집(crawl-namdo-*.mjs)을 대신한다.
//
// 실행 (기본은 dry-run: 결과 JSON과 짝 맞추기 검수 CSV만 쓴다. Firestore에는 쓰지 않는다):
//   TOURAPI_KEY=... GCP_TOKEN=$(gcloud auth print-access-token) node scripts/import-tourapi.mjs --out tourapi.json
//   ... --write          짝이 맞은 기존 문서(nd-*·ta-*)는 정해진 칸만 고치고, 새 항목은 ta-<contentid> 문서로 만든다
//   ... --overview       공통정보조회로 소개 글·홈페이지를 채운다 (항목마다 1건 호출, --overview-limit 기본 900)
//   ... --year 2026      축제를 가져올 해 (기본: 올해 1월 1일부터 시작하는 행사)
//
// - TOURAPI_KEY: data.go.kr 일반 인증키(Decoding). 스크립트에서만 쓰고 웹 번들·저장소에 넣지 않는다 (VITE_ 금지)
// - 지역: 법정동 코드 12(전남광주통합특별시)에서 광주 5개 구를 뺀 22개 시군. 예전 areaCode(38)는 일부만 와서 쓰지 않는다
// - 사진: 대표 사진 원본 주소를 그대로 쓴다(복사·가공 없음). 주소 끝에 공공누리 유형을 붙인다 —
//   Type1 → "#kogl1"(출처표시), Type3 → "#kogl3"(변경금지 → 화면에서 자르지 않음, src/shared/lib/photo.ts)
// - GCP_TOKEN이 있으면 기존 문서를 읽어 짝을 맞춘다(읽기만). 없으면 모두 새 문서로 계획한다 (--write에는 필수)
// - 기존 문서는 id를 바꾸지 않는다(저장한 장소·코스가 가리킨다). 영업시간·태그·이용 조건·번역·공개 상태·종류는 건드리지 않는다.
//   남도여행 소개 글은 지운다(--overview면 TourAPI 소개 글로 바꾼다). 관리자가 올린 사진은 그대로 둔다
// - 짝이 맞은 문서가 운영팀 문서(nd-·ta- 아닌 id)면 고치지도 새로 만들지도 않는다 (중복 방지)
// - 짝이 없는 남도여행 문서(nd-*)는 그대로 둔다 — 내릴지는 운영 결정 (docs/handover/03 3장)
import { writeFileSync } from "node:fs";
import { commitDocs, listDocs, patchFields } from "./lib/firebase-rest.mjs";
import { SIGUN, TODAY, pool, text } from "./lib/namdo.mjs";
import {
  API,
  PLACE_TYPES,
  REGION,
  check,
  festivalFields,
  makeMatcher,
  newFestival,
  newPlace,
  photoPatch,
  placeFields,
  sourcesPatch,
} from "./lib/tourapi.mjs";

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const WRITE = args.includes("--write");
const OVERVIEW = args.includes("--overview");
const OVERVIEW_LIMIT = Number(arg("--overview-limit") ?? 900);
const OUT = arg("--out");
const YEAR = Number(arg("--year") ?? new Date().getFullYear());
const KEY = process.env.TOURAPI_KEY;
const NOW = new Date().toISOString();

let calls = 0;
/** 응답 오류는 코드만 남긴다 — 요청 주소에는 인증키가 들어 있어 로그에 쓰지 않는다 */
async function api(op, params) {
  calls++;
  const q = new URLSearchParams({
    serviceKey: KEY,
    MobileOS: "ETC",
    MobileApp: "jeonnamtrip",
    _type: "json",
    ...params,
  });
  const res = await fetch(`${API}/${op}?${q}`);
  const body = await res.text();
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    // 인증키 오류 등은 JSON이 아닌 XML로 온다
    throw new Error(
      `${op}: HTTP ${String(res.status)} ${body.match(/<returnAuthMsg>([^<]*)/)?.[1] ?? ""}`,
    );
  }
  const { header, body: b } = json.response ?? {};
  if (header?.resultCode !== "0000")
    throw new Error(`${op}: ${header?.resultCode} ${header?.resultMsg}`);
  const item = b?.items?.item ?? [];
  return { items: Array.isArray(item) ? item : [item], total: Number(b?.totalCount ?? 0) };
}

async function all(op, params) {
  const out = [];
  for (let page = 1; ; page++) {
    const { items, total } = await api(op, { ...params, numOfRows: "1000", pageNo: String(page) });
    out.push(...items);
    if (out.length >= total || items.length === 0) return out;
  }
}

/** 법정동 시군 코드(뒤 3자리) → SigunCode. 광주 구는 SIGUN에 없어 빠진다 */
async function siguns() {
  const { items } = await api("ldongCode2", { lDongRegnCd: REGION, numOfRows: "100" });
  const map = new Map();
  for (const x of items) {
    const code = SIGUN[String(x.name).replace(/(시|군)$/, "")];
    if (code) map.set(String(x.code), code);
  }
  if (map.size !== Object.keys(SIGUN).length)
    throw new Error(`전남 시군 코드가 ${String(map.size)}개만 왔어요 (22개여야 해요)`);
  return map;
}

async function lclsNames() {
  const { items } = await api("lclsSystmCode2", { lclsSystmListYn: "Y", numOfRows: "1000" });
  const map = new Map();
  for (const x of items) {
    map.set(x.lclsSystm2Cd, x.lclsSystm2Nm);
    map.set(x.lclsSystm3Cd, x.lclsSystm3Nm);
  }
  return map;
}

/** 소개 글·홈페이지 (공통정보조회) */
async function overviewOf(contentId) {
  const { items } = await api("detailCommon2", { contentId });
  const x = items[0] ?? {};
  const href = String(x.homepage ?? "").match(/https?:\/\/[^"'<>\s]+/)?.[0];
  return {
    summary: text(x.overview ?? "") || undefined,
    homepage: href ? [{ platform: "official", url: href, label: "공식 홈페이지" }] : [],
  };
}

const csv = (rows) =>
  rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");

async function main() {
  if (!KEY) throw new Error("TOURAPI_KEY(data.go.kr 일반 인증키)가 필요해요.");
  if (WRITE && !process.env.GCP_TOKEN) throw new Error("--write에는 GCP_TOKEN이 필요해요.");
  const report = { calls: 0, places: {}, festivals: {}, photos: {}, errors: [] };

  const sigunOf = await siguns();
  const lcls = await lclsNames();

  // ── 1) 목록 ──
  const placeItems = [];
  for (const type of Object.keys(PLACE_TYPES)) {
    const rows = await all("areaBasedList2", { lDongRegnCd: REGION, contentTypeId: type });
    placeItems.push(...rows.filter((x) => sigunOf.has(String(x.lDongSignguCd))));
  }
  const festivalItems = (
    await all("searchFestival2", { eventStartDate: `${String(YEAR)}0101`, lDongRegnCd: REGION })
  ).filter((x) => sigunOf.has(String(x.lDongSignguCd)) && x.eventstartdate && x.eventenddate);

  const places = placeItems.map((x) => placeFields(x, sigunOf.get(String(x.lDongSignguCd)), lcls));
  const festivals = festivalItems.map((x) =>
    festivalFields(x, sigunOf.get(String(x.lDongSignguCd))),
  );
  for (const f of [...places, ...festivals]) {
    const kogl = f.photos[0]?.match(/#kogl(\d)$/)?.[1];
    const k = kogl ? `공공누리 제${kogl}유형` : "사진 없음·유형 없음";
    report.photos[k] = (report.photos[k] ?? 0) + 1;
  }

  // ── 2) 기존 문서와 짝 맞추기 (읽기만) ──
  const canRead = Boolean(process.env.GCP_TOKEN);
  const fields = [
    "name",
    "sigun",
    "location",
    "photos",
    "photoCredit",
    "sources",
    "checks",
    "tourapiContentId",
  ];
  const existingPlaces = canRead ? await listDocs("places", [...fields, "category"]) : [];
  const existingFestivals = canRead
    ? await listDocs("festivals", [...fields, "startDate", "endDate"])
    : [];

  const plan = (kind, items, existing) => {
    const m = makeMatcher(existing, kind);
    const patches = [];
    const creates = [];
    const skipped = [];
    for (const it of items) {
      const doc = m.match(it);
      if (!doc) creates.push({ id: `ta-${it.tourapiContentId}`, item: it });
      else if (/^(nd|ta)-/.test(doc.id)) patches.push({ id: doc.id, cur: doc, item: it });
      else skipped.push({ id: doc.id, name: it.name });
    }
    const leftover = existing.filter((e) => e.id.startsWith("nd-") && !m.used.has(e.id));
    return { patches, creates, skipped, leftover, review: m.review };
  };
  const pp = plan("place", places, existingPlaces);
  const fp = plan("festival", festivals, existingFestivals);

  // ── 3) 소개 글 (선택) — 기존 문서 갱신분부터 ──
  const extra = new Map();
  if (OVERVIEW) {
    const targets = [...pp.patches, ...fp.patches, ...pp.creates, ...fp.creates].slice(
      0,
      OVERVIEW_LIMIT,
    );
    await pool(targets, 4, async ({ item }) => {
      try {
        extra.set(item.tourapiContentId, await overviewOf(item.tourapiContentId));
      } catch (e) {
        report.errors.push(`소개 ${item.tourapiContentId}: ${e.message}`);
      }
    });
  }
  const more = (it) => extra.get(it.tourapiContentId) ?? { summary: undefined, homepage: [] };

  // ── 4) 문서로 바꾸기 ──
  // TourAPI에 없는 사실 칸(주소·전화 등)은 지우지 않는다 — undefined 칸은 updateMask로 지워지므로 미리 뺀다
  const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
  const placePatch = ({ cur, item }) => {
    const { photos: _p, photoCredit: _c, category: _cat, sigun: _s, ...rest } = item;
    const { summary, homepage } = more(item);
    return {
      ...defined(rest),
      // 남도여행 소개 글은 지운다 (undefined → updateMask로 삭제)
      summary,
      ...photoPatch(cur, item),
      sources: sourcesPatch(cur.sources, homepage),
      checks: {
        location: check(TODAY),
        info: check(TODAY),
        hours:
          cur.checks?.hours?.state === "verified"
            ? cur.checks.hours
            : check(TODAY, " · 영업시간 정보 없음"),
      },
      updatedAt: NOW,
    };
  };
  const festivalPatch = ({ cur, item }) => {
    // 날짜·날짜별 운영·프로그램은 운영팀이 고쳤을 수 있어 그대로 둔다
    const { photos: _p, photoCredit: _c, startDate: _sd, endDate: _ed, sigun: _s, ...rest } = item;
    const { summary, homepage } = more(item);
    return {
      ...defined(rest),
      summary,
      ...photoPatch(cur, item),
      sources: sourcesPatch(cur.sources, homepage),
      checks: {
        schedule: cur.checks?.schedule ?? check(TODAY),
        location: check(TODAY),
        info: check(TODAY),
      },
      updatedAt: NOW,
    };
  };
  const withMore = (doc, item) => {
    const { summary, homepage } = more(item);
    return { ...doc, ...(summary ? { summary } : {}), sources: [...homepage, ...doc.sources] };
  };

  const writes = {
    placePatches: pp.patches.map((p) => ({ id: p.id, data: placePatch(p) })),
    placeCreates: pp.creates.map((c) => ({
      id: c.id,
      data: withMore(newPlace(c.item, TODAY, NOW), c.item),
    })),
    festivalPatches: fp.patches.map((p) => ({ id: p.id, data: festivalPatch(p) })),
    festivalCreates: fp.creates.map((c) => ({
      id: c.id,
      data: withMore(newFestival(c.item, TODAY, NOW), c.item),
    })),
  };

  for (const [k, p] of [
    ["places", pp],
    ["festivals", fp],
  ]) {
    report[k] = {
      fromTourApi: k === "places" ? places.length : festivals.length,
      patchExisting: p.patches.length,
      create: p.creates.length,
      skipOperatorDocs: p.skipped.length,
      namdoLeftUnmatched: p.leftover.length,
      review: p.review.length,
    };
  }
  report.matchedAgainstFirestore = canRead;

  // ── 5) 쓰기 ──
  if (WRITE) {
    report.written = { patched: 0, created: 0 };
    for (const [col, list] of [
      ["places", writes.placePatches],
      ["festivals", writes.festivalPatches],
    ]) {
      await pool(list, 4, async ({ id, data }) => {
        try {
          await patchFields(col, id, data);
          report.written.patched++;
        } catch (e) {
          report.errors.push(`patch ${id}: ${e.message}`);
        }
      });
    }
    for (const [col, list] of [
      ["places", writes.placeCreates],
      ["festivals", writes.festivalCreates],
    ]) {
      await commitDocs(list.map(({ id, data }) => ({ collection: col, id, data })));
      report.written.created += list.length;
    }
  }
  report.calls = calls;

  if (OUT) {
    writeFileSync(
      OUT,
      JSON.stringify(
        {
          report,
          writes,
          skipped: [...pp.skipped, ...fp.skipped],
          leftover: {
            places: pp.leftover.map((e) => [e.id, e.name]),
            festivals: fp.leftover.map((e) => [e.id, e.name]),
          },
        },
        null,
        2,
      ),
    );
    writeFileSync(
      OUT.replace(/\.json$/, "") + "-review.csv",
      csv([
        ["kind", "contentId", "tourapiName", "existingId", "existingName", "meters"],
        ...pp.review.map((r) => [
          "place",
          r.contentId,
          r.name,
          r.existingId,
          r.existingName,
          r.meters,
        ]),
        ...fp.review.map((r) => [
          "festival",
          r.contentId,
          r.name,
          r.existingId,
          r.existingName,
          r.meters,
        ]),
      ]),
    );
  }
  console.log(
    JSON.stringify(
      {
        ...report,
        errors: report.errors.slice(0, 20),
        errorCount: report.errors.length,
        write: WRITE,
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
