// 콘텐츠 사진의 이용 조건 — 수집·가져오기 스크립트가 사진 주소 끝에 공공누리 유형을 붙인다 ("…jpg#kogl3").
// 제3·4유형은 변경금지라 화면에서 자르지 않고 전체를 보여 준다. 조각(#)은 서버로 가지 않아 이미지 요청에는 영향이 없다.

/** 변경금지(공공누리 제3·4유형) 사진인지 */
export function keepWhole(url: string | null | undefined): boolean {
  return /#kogl[34]$/.test(url ?? "");
}

/** 사진 맞춤 클래스 — 변경금지 사진은 남는 칸을 옅은 배경으로 채우고, 나머지는 틀에 맞춰 자른다 */
export function photoFit(url: string | null | undefined): string {
  return keepWhole(url) ? "bg-background-subtle object-contain" : "object-cover";
}
