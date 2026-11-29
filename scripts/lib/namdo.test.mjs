// 출처표시 도우미 점검 — 실행: node --test scripts/lib/namdo.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeNamdoSources, photoCredit, placePageUrl, SITE } from "./namdo.mjs";

test("장소 원문 주소는 시군 메뉴 번호·지역 코드·infoId를 담는다", () => {
  assert.equal(
    placePageUrl("목포", "0000012898"),
    `${SITE}/tour/info/area/areaList.do?menuCd=T002001001&area=AREA_MOKPO&infoId=0000012898`,
  );
  assert.match(placePageUrl("신안", "1"), /menuCd=T002001022&area=AREA_SINAN&infoId=1$/);
});

test("사진 출처 문구는 제공처가 있으면 앞에 둔다", () => {
  assert.equal(photoCredit(), "사진: 남도여행길잡이(namdokorea.com) · 공공누리 제4유형");
  assert.equal(
    photoCredit(["강진군청", "홍길동"]),
    "사진: 강진군청, 홍길동 · 남도여행길잡이(namdokorea.com) · 공공누리 제4유형",
  );
});

test("출처만 채울 때 운영자·공식 링크는 두고 남도여행 링크만 바꾼다", () => {
  const official = { platform: "official", url: "https://example.go.kr", label: "공식 홈페이지" };
  const old = { platform: "other", url: SITE, label: "남도여행길잡이" };
  const fresh = { platform: "other", url: `${SITE}/tour/x?infoId=1`, label: "남도여행길잡이" };
  assert.deepEqual(mergeNamdoSources([official, old], [official, fresh]), [official, fresh]);
  assert.deepEqual(mergeNamdoSources(undefined, [fresh]), [fresh]);
});

test("남도여행 사진에는 제4유형(변경금지) 표시를 한 번만 붙인다", async () => {
  const { kogl4 } = await import("./namdo.mjs");
  assert.equal(kogl4("https://x/a.jpg?alt=media"), "https://x/a.jpg?alt=media#kogl4");
  assert.equal(kogl4("https://x/a.jpg#kogl4"), "https://x/a.jpg#kogl4");
});
