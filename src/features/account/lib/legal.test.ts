import { describe, expect, it } from "vitest";
import { PRIVACY, TERMS, type LegalDoc } from "./legal";
import { PRIVACY_EN, TERMS_EN } from "./legal-en";
import { PRIVACY_JA, TERMS_JA } from "./legal-ja";

/** 조항 수와 조항별 문단·목록 구성이 같으면 번역에서 조항이 빠지거나 밀리지 않았다는 뜻 */
const shapeOf = (doc: LegalDoc) =>
  doc.sections.map((s) => s.body.map((b) => (typeof b === "string" ? "p" : b.length)));

describe("약관·처리방침 번역본", () => {
  it.each([
    ["이용약관 영어", TERMS, TERMS_EN],
    ["이용약관 일본어", TERMS, TERMS_JA],
    ["처리방침 영어", PRIVACY, PRIVACY_EN],
    ["처리방침 일본어", PRIVACY, PRIVACY_JA],
  ])("%s는 한국어 원문과 조항 구성이 같다", (_, ko, translated) => {
    expect(shapeOf(translated)).toEqual(shapeOf(ko));
  });
});
