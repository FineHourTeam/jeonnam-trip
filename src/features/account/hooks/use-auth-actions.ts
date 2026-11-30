// 로그인·로그아웃·필수 동의·탈퇴 — 화면은 이 훅만 쓴다 (Firebase Auth·Firestore·카카오 SDK는 api/ 경유).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "@/app/paths";
import { useTripDraftStore } from "@/features/trips";
import {
  completeKakaoLogin,
  signInWithGoogle,
  signOutUser,
  startKakaoLogin,
} from "../api/auth-api";
import { deleteMyAccount, hasConsented, saveConsent } from "../api/account-api";
import { kakaoRedirectUriOf, type LoginProvider } from "../lib/login";
import { useKakaoLoginStore } from "./use-kakao-login-store";

const consentKey = (uid: string) => ["account", "consent", uid] as const;

/** 필수 동의를 한 적이 있는지 (로그인한 사람만) */
export function useConsented(uid: string) {
  return useQuery({
    queryKey: consentKey(uid),
    queryFn: () => hasConsented(uid),
    staleTime: Infinity,
  });
}

/** 필수 동의를 저장한다 — 저장되면 useConsented가 true가 되어 팝업이 닫힌다 */
export function useSaveConsent(uid: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => saveConsent(uid),
    onSuccess: () => {
      qc.setQueryData(consentKey(uid), true);
    },
  });
}

/**
 * mutate("kakao" | "google") — 실패 시 LoginError(reason). 작성 중인 초안(localStorage)은 건드리지 않는다.
 * Google은 팝업으로 바로 로그인하고, 카카오는 카카오 화면으로 떠난다 (돌아오면 useKakaoCallback이 마무리하고 returnTo로 보낸다).
 */
export function useSignIn(returnTo: string) {
  return useMutation({
    mutationFn: async (provider: LoginProvider) => {
      if (provider === "google") return signInWithGoogle();
      const state = crypto.randomUUID();
      useKakaoLoginStore.getState().begin({ state, returnTo });
      await startKakaoLogin({ redirectUri: kakaoRedirectUriOf(window.location.origin), state });
    },
  });
}

/**
 * 카카오 콜백 화면 — 인가 코드로 로그인을 마무리한다. 코드는 한 번만 쓸 수 있어서 mutation 대신
 * 코드별 쿼리로 둔다 (StrictMode·재렌더에도 한 번만 호출). 성공하면 돌아갈 경로를 돌려준다.
 */
export function useKakaoCallback(code: string | null) {
  return useQuery({
    queryKey: ["auth", "kakao-callback", code],
    queryFn: async () => {
      await completeKakaoLogin({
        code: code ?? "",
        redirectUri: kakaoRedirectUriOf(window.location.origin),
      });
      const returnTo = useKakaoLoginStore.getState().pending?.returnTo ?? paths.home;
      useKakaoLoginStore.getState().clear();
      return returnTo;
    },
    enabled: code !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** 로그아웃 후 이전 사용자의 캐시와 이 기기의 작성 중 초안을 함께 지운다 (unknown-unknowns #34) */
export function useSignOut() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: signOutUser,
    onSuccess: () => {
      qc.clear();
      useTripDraftStore.getState().clear();
    },
  });
}

/** 계정 삭제(회원 탈퇴) — 서버 데이터와 로그인 계정을 지운 뒤 로그아웃 때처럼 캐시와 작성 중 초안도 지운다 */
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteMyAccount,
    onSuccess: () => {
      qc.clear();
      useTripDraftStore.getState().clear();
    },
  });
}
