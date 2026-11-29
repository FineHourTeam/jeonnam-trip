// 정보 원문 링크 — 제공처 이름(없으면 주소의 호스트)으로 원문을 연다. 공공누리 출처표시는 온라인에서 원문 링크를 함께 둔다.
// 장소 상세(S05)·축제 상세(S03)의 "정보 출처와 확인"이 같이 쓴다. http(s)가 아닌 주소는 빼고, 남는 게 없으면 그리지 않는다.
import { safeHttpUrl } from "@/shared/lib/format";
import type { SourceLink } from "@/shared/domain";

interface SourceLinksProps {
  sources: SourceLink[];
  /** 링크 문구 (예: label → "남도여행길잡이 원문 보기") */
  text: (label: string) => string;
}

export function SourceLinks({ sources, text }: SourceLinksProps) {
  const links = sources.flatMap((s) => {
    const url = safeHttpUrl(s.url);
    return url ? [{ url, label: s.label ?? new URL(url).hostname }] : [];
  });
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {links.map((l) => (
        <li key={l.url}>
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            {text(l.label)}
          </a>
        </li>
      ))}
    </ul>
  );
}
