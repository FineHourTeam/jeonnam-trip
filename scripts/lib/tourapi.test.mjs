// TourAPI 변환·짝 맞추기 점검 — 실행: node --test scripts/lib/tourapi.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { SITE } from "./namdo.mjs";
import {
  SOURCE,
  key,
  makeMatcher,
  photoOf,
  photoPatch,
  placeFields,
  sourcesPatch,
} from "./tourapi.mjs";

const item = {
  contentid: "127480",
  contenttypeid: "39",
  title: "구례 산들카페",
  addr1: "전남광주통합특별시 구례군 산동면",
  mapx: "127.46",
  mapy: "35.30",
  tel: "-",
  firstimage: "http://tong.visitkorea.or.kr/cms/a.jpg",
  cpyrhtDivCd: "Type3",
  lclsSystm2: "FD05",
  lclsSystm3: "FD050100",
};
const lcls = new Map([["FD050100", "카페"]]);

test("사진은 원본 주소에 공공누리 유형을 붙이고, 유형이 없으면 쓰지 않는다", () => {
  assert.deepEqual(photoOf(item), {
    photos: ["https://tong.visitkorea.or.kr/cms/a.jpg#kogl3"],
    photoCredit: "사진: 한국관광공사 · 공공누리 제3유형",
  });
  assert.deepEqual(photoOf({ ...item, cpyrhtDivCd: "" }), { photos: [] });
});

test("음식점 중 카페 분류는 cafe, 빈 전화(-)는 버린다", () => {
  const f = placeFields(item, "gurye", lcls);
  assert.equal(f.category, "cafe");
  assert.equal(f.subcategory, "카페");
  assert.equal(f.phone, undefined);
  assert.deepEqual(f.location, { lat: 35.3, lng: 127.46 });
});

test("비교용 이름은 앞의 시군 이름을 뗀다", () => {
  assert.equal(key("구례 석주관성", "gurye"), key("석주관성", "gurye"));
  assert.equal(key("구례군 석주관성", "gurye"), "석주관성");
});

test("짝 맞추기: 같은 이름은 2km, 비슷한 이름은 같은 종류·300m 안", () => {
  const at = (lat) => ({ lat, lng: 127 });
  const existing = [
    {
      id: "nd-p-1",
      name: "관방제림",
      sigun: "damyang",
      category: "attraction",
      location: at(35.32),
    },
    {
      id: "nd-p-2",
      name: "관매도 솔밭식당",
      sigun: "jindo",
      category: "restaurant",
      location: at(34.2),
    },
  ];
  const m = makeMatcher(existing, "place");
  const near = (lat, extra) => ({
    sigun: "damyang",
    category: "attraction",
    location: at(lat),
    ...extra,
  });
  assert.equal(
    m.match(near(35.326, { name: "담양 관방제림", tourapiContentId: "a" }))?.id,
    "nd-p-1",
  );
  // 이름만 겹치고 종류가 다르면 짝이 아니다 (섬 ≠ 식당)
  const jindo = {
    name: "관매도",
    sigun: "jindo",
    category: "attraction",
    location: at(34.2),
    tourapiContentId: "b",
  };
  assert.equal(m.match(jindo), null);
  assert.equal(m.review.length, 1);
});

test("짝 맞추기: tourapiContentId가 같으면 이름이 달라도 그 문서", () => {
  const m = makeMatcher(
    [{ id: "ta-9", name: "옛 이름", sigun: "mokpo", tourapiContentId: "9" }],
    "place",
  );
  assert.equal(m.match({ name: "새 이름", sigun: "mokpo", tourapiContentId: "9" })?.id, "ta-9");
});

test("사진 갱신: 관리자 사진은 두고, 수집 사진은 바꾸거나 남도여행 사진만 지운다", () => {
  const crawled =
    "https://firebasestorage.googleapis.com/v0/b/x/o/content%2Fplaces%2Fnd-p-1%2F01.jpg?alt=media#kogl4";
  const admin =
    "https://firebasestorage.googleapis.com/v0/b/x/o/content%2Fplaces%2Fnd-p-1%2F1732000000000.jpg?alt=media&token=t";
  const tour = photoOf(item);
  assert.deepEqual(photoPatch({ photos: [admin] }, tour), {});
  assert.deepEqual(photoPatch({ photos: [crawled] }, tour), tour);
  assert.deepEqual(photoPatch({ photos: [crawled] }, { photos: [] }), {
    photos: [],
    photoCredit: undefined,
  });
  // 시군 누리집에서 받은 사진은 TourAPI 사진이 없으면 둔다
  const credited = crawled.replace("%2F01.jpg", "%2Fcredited-01.jpg");
  assert.deepEqual(
    photoPatch(
      { photos: [credited], photoCredit: "사진: 무안군 · 공공누리 제4유형" },
      { photos: [] },
    ),
    {},
  );
});

test("출처 갱신: 운영자 링크는 두고 남도여행 링크를 TourAPI 출처로 바꾼다", () => {
  const official = { platform: "official", url: "https://example.go.kr" };
  const namdo = { platform: "other", url: `${SITE}/x`, label: "남도여행길잡이" };
  assert.deepEqual(sourcesPatch([official, namdo]), [official, SOURCE]);
  assert.deepEqual(sourcesPatch([official, SOURCE]), [official, SOURCE]);
});
