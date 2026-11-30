// 필수 동의 팝업 — 동의 기록이 없는 사람에게만 뜨고, 셋 다 체크해 저장해야 닫히며, 거절하면 로그아웃하는지 확인한다.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ConsentGate } from "./consent-gate";

const api = vi.hoisted(() => ({
  hasConsented: vi.fn<(uid: string) => Promise<boolean>>(),
  saveConsent: vi.fn<(uid: string) => Promise<void>>(),
  signOutUser: vi.fn<() => Promise<void>>(),
}));
vi.mock("../api/account-api", () => ({
  hasConsented: api.hasConsented,
  saveConsent: api.saveConsent,
  deleteMyAccount: vi.fn(),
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

  test("동의하지 않으면 로그아웃한다", async () => {
    api.hasConsented.mockResolvedValue(false);
    const user = userEvent.setup();
    renderGate();

    await user.click(await screen.findByRole("button", { name: "동의하지 않고 로그아웃" }));
    expect(api.signOutUser).toHaveBeenCalled();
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
