import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, test } from "vitest";
import { allAgreed, NO_CONSENT } from "../lib/legal";
import { LoginConsent } from "./login-consent";

function Harness() {
  const [consent, setConsent] = useState(NO_CONSENT);
  return (
    <MemoryRouter>
      <LoginConsent value={consent} onChange={setConsent} />
      <button type="button" disabled={!allAgreed(consent)}>
        로그인
      </button>
    </MemoryRouter>
  );
}

describe("LoginConsent", () => {
  test("필수 항목 셋 다 체크해야 로그인할 수 있다", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const login = screen.getByRole("button", { name: "로그인" });
    expect(login).toBeDisabled();

    await user.click(screen.getByLabelText(/만 14세 이상이에요/));
    await user.click(screen.getByLabelText(/서비스 이용약관에 동의해요/));
    expect(login).toBeDisabled();
    expect(screen.getByLabelText("모두 동의해요")).not.toBeChecked();

    await user.click(screen.getByLabelText(/개인정보 수집·이용에 동의해요/));
    expect(login).toBeEnabled();
    expect(screen.getByLabelText("모두 동의해요")).toBeChecked();
  });

  test("모두 동의는 전체를 켜고 끄며, 하나를 풀면 모두 동의도 풀린다", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const all = screen.getByLabelText("모두 동의해요");

    await user.click(all);
    for (const name of [/만 14세/, /이용약관에/, /수집·이용에/]) {
      expect(screen.getByLabelText(name)).toBeChecked();
    }

    await user.click(screen.getByLabelText(/이용약관에/));
    expect(all).not.toBeChecked();
    expect(screen.getByRole("button", { name: "로그인" })).toBeDisabled();

    await user.click(all);
    await user.click(all);
    for (const name of [/만 14세/, /이용약관에/, /수집·이용에/]) {
      expect(screen.getByLabelText(name)).not.toBeChecked();
    }
  });

  test("약관과 처리방침은 새 탭으로 연다", () => {
    render(<Harness />);
    expect(screen.getByRole("link", { name: "서비스 이용약관 보기" })).toHaveAttribute(
      "href",
      "/terms",
    );
    const privacy = screen.getByRole("link", { name: "개인정보 처리방침 보기" });
    expect(privacy).toHaveAttribute("href", "/privacy");
    expect(privacy).toHaveAttribute("target", "_blank");
  });
});
