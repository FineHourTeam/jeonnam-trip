import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { SourceLinks } from "./source-links";

const text = (label: string) => `${label} 원문 보기`;

describe("SourceLinks", () => {
  test("제공처 이름으로 원문 링크를 걸고, 이름이 없으면 호스트를 쓰고, http(s)가 아닌 주소는 뺀다", () => {
    render(
      <SourceLinks
        text={text}
        sources={[
          {
            platform: "other",
            url: "https://www.namdokorea.com/tour/info/area/areaList.do?infoId=1",
            label: "남도여행길잡이",
          },
          { platform: "official", url: "https://www.suncheon.go.kr/" },
          { platform: "other", url: "javascript:alert(1)", label: "위험한 링크" },
        ]}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(screen.getByRole("link", { name: "남도여행길잡이 원문 보기" })).toHaveAttribute(
      "href",
      "https://www.namdokorea.com/tour/info/area/areaList.do?infoId=1",
    );
    expect(screen.getByRole("link", { name: "www.suncheon.go.kr 원문 보기" })).toBeInTheDocument();
    expect(screen.queryByText(/위험한 링크/)).not.toBeInTheDocument();
  });

  test("보여 줄 링크가 없으면 아무것도 그리지 않는다", () => {
    const { container } = render(<SourceLinks text={text} sources={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
