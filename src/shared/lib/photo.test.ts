import { describe, expect, it } from "vitest";
import { keepWhole, photoFit } from "./photo";

describe("사진 이용 조건", () => {
  it("공공누리 제3·4유형(변경금지) 사진은 자르지 않는다", () => {
    expect(keepWhole("https://tong.visitkorea.or.kr/a.jpg#kogl3")).toBe(true);
    expect(keepWhole("https://firebasestorage.googleapis.com/x?alt=media#kogl4")).toBe(true);
    expect(photoFit("https://tong.visitkorea.or.kr/a.jpg#kogl3")).toContain("object-contain");
  });

  it("제1유형·표시 없는 사진은 틀에 맞춰 자른다", () => {
    expect(keepWhole("https://tong.visitkorea.or.kr/a.jpg#kogl1")).toBe(false);
    expect(keepWhole("https://example.com/a.jpg")).toBe(false);
    expect(keepWhole(undefined)).toBe(false);
    expect(photoFit("https://example.com/a.jpg")).toBe("object-cover");
  });
});
