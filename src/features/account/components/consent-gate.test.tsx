// 필수 동의 팝업 — 동의 기록이 없는 사람에게만 뜨고, 셋 다 체크해 저장해야 닫히며, 거절하면 확인 뒤 탈퇴하는지 확인한다.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ConsentGate } from "./consent-gate";

const api = vi.hoisted(() => ({
  hasConsented: vi.fn<(uid: string) => Promise<boolean>>(),
  saveConsent: vi.fn<(uid: string) => Promise<void>>(),
  deleteMyAccount: vi.fn<() => Promise<void>>(),
  signOutUser: vi.fn<() => Promise<void>>(),
  RecentLoginRequiredError: class RecentLoginRequiredError extends Error {},
}));
vi.mock("../api/account-api", () => ({
  hasConsented: api.hasConsented,
  saveConsent: api.saveConsent,
  deleteMyAccount: api.deleteMyAccount,
  RecentLoginRequiredError: api.RecentLoginRequiredError,
}));
vi.mock("../api/auth-api", () => ({
  signOutUser: api.signOutUser,
  signInWithGoogle: vi.fn(),
  startKakaoLogin: vi.fn(),
  completeKakaoLogin: vi.fn(),
}));
vi.mock("@/features/trips", () => ({
  useTripDraftStore: { getState: () => ({ clear: vi.fn() }) },
}));

function renderGate() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ConsentGate uid="u1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const checkAll = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByLabelText("모두 동의해요"));
};

describe("ConsentGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.saveConsent.mockResolvedValue(undefined);
    api.signOutUser.mockResolvedValue(undefined);
    api.deleteMyAccount.mockResolvedValue(undefined);
  });

  test("동의 기록이 없으면 팝업이 뜨고, 셋 다 체크해 저장하면 닫힌다", async () => {
    api.hasConsented.mockResolvedValue(false);
    const user = userEvent.setup();
    renderGate();

    const agree = await screen.findByRole("button", { name: "동의하고 계속하기" });
    expect(agree).toBeDisabled();
    await user.click(screen.getByLabelText(/만 14세 이상이에요/));
    expect(agree).toBeDisabled();
    await checkAll(user);
    expect(agree).toBeEnabled();

    await user.click(agree);
    expect(api.saveConsent).toHaveBeenCalledWith("u1");
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  test("동의 기록이 있으면 팝업을 띄우지 않는다", async () => {
    api.hasConsented.mockResolvedValue(true);
    renderGate();
    await waitFor(() => {
      expect(api.hasConsented).toHaveBeenCalledWith("u1");
    });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  test("회원 탈퇴는 한 번 더 확인받은 뒤 계정을 지우고, 돌아가기로 동의 화면에 돌아올 수 있다", async () => {
    api.hasConsented.mockResolvedValue(false);
    const user = userEvent.setup();
    renderGate();

    await user.click(await screen.findByRole("button", { name: "회원 탈퇴" }));
    expect(screen.getByText("탈퇴할까요?")).toBeInTheDocument();
    expect(api.deleteMyAccount).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "돌아가기" }));
    await user.click(screen.getByRole("button", { name: "회원 탈퇴" }));
    await user.click(screen.getByRole("button", { name: "탈퇴하기" }));
    expect(api.deleteMyAccount).toHaveBeenCalledTimes(1);
  });

  test("로그인이 오래돼 지울 수 없으면 다시 로그인을 안내하고, 누르면 로그아웃한다", async () => {
    api.hasConsented.mockResolvedValue(false);
    api.deleteMyAccount.mockRejectedValue(new api.RecentLoginRequiredError());
    const user = userEvent.setup();
    renderGate();

    await user.click(await screen.findByRole("button", { name: "회원 탈퇴" }));
    await user.click(screen.getByRole("button", { name: "탈퇴하기" }));
    await user.click(await screen.findByRole("button", { name: "다시 로그인하기" }));
    expect(api.signOutUser).toHaveBeenCalled();
  });

  test("탈퇴에 실패하면 확인 화면에 그대로 두고 안내한다", async () => {
    api.hasConsented.mockResolvedValue(false);
    api.deleteMyAccount.mockRejectedValue(new Error("offline"));
    const user = userEvent.setup();
    renderGate();

    await user.click(await screen.findByRole("button", { name: "회원 탈퇴" }));
    await user.click(screen.getByRole("button", { name: "탈퇴하기" }));
    expect(await screen.findByText(/계정을 삭제하지 못했어요/)).toBeInTheDocument();
    expect(screen.getByText("탈퇴할까요?")).toBeInTheDocument();
  });

  test("저장에 실패하면 팝업을 그대로 두고 다시 누르라고 안내한다", async () => {
    api.hasConsented.mockResolvedValue(false);
    api.saveConsent.mockRejectedValue(new Error("offline"));
    const user = userEvent.setup();
    renderGate();

    await screen.findByRole("alertdialog");
    await checkAll(user);
    await user.click(screen.getByRole("button", { name: "동의하고 계속하기" }));
    expect(await screen.findByText(/동의를 저장하지 못했어요/)).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
