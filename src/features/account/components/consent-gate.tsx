// 필수 동의 팝업 — 로그인한 사람에게 동의 기록이 없으면 띄운다 (앱 레이아웃이 붙인다).
// 동의를 저장해야 닫히고, 동의하지 않으면 한 번 더 확인받은 뒤 회원 탈퇴한다(계정 화면의 탈퇴와 같은 흐름).
// 기록을 읽지 못하면 띄우지 않고 다음 접속 때 다시 확인한다.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { paths } from "@/app/paths";
import { LoadingIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { RecentLoginRequiredError } from "../api/account-api";
import {
  useConsented,
  useDeleteAccount,
  useSaveConsent,
  useSignOut,
} from "../hooks/use-auth-actions";
import { allAgreed, NO_CONSENT } from "../lib/legal";
import { LoginConsent } from "./login-consent";

/** consent: 동의 받기 → withdraw: 탈퇴 확인 → relogin: 로그인이 오래돼 지울 수 없을 때 다시 로그인 안내 */
type Step = "consent" | "withdraw" | "relogin";

export function ConsentGate({ uid }: { uid: string }) {
  const { t } = useTranslation("account");
  const navigate = useNavigate();
  const location = useLocation();
  const consented = useConsented(uid);
  const save = useSaveConsent(uid);
  const deleteAccount = useDeleteAccount();
  const signOut = useSignOut();
  const [consent, setConsent] = useState(NO_CONSENT);
  const [step, setStep] = useState<Step>("consent");
  const busy = save.isPending || deleteAccount.isPending || signOut.isPending;

  // 지우거나 로그아웃하면 인증 상태가 바뀌며 앱 레이아웃이 이 팝업을 내린다 — 호출별 콜백 대신 await로 이어간다
  const onWithdraw = async () => {
    try {
      await deleteAccount.mutateAsync();
      toast.success(t("account.deleted"));
      void navigate(paths.home, { replace: true });
    } catch (err) {
      if (err instanceof RecentLoginRequiredError) setStep("relogin");
    }
  };
  // 다시 로그인하면 이 팝업이 다시 뜨고, 그때는 바로 지울 수 있다
  const onRelogin = async () => {
    try {
      await signOut.mutateAsync();
      void navigate(paths.login, {
        replace: true,
        state: { from: location.pathname + location.search },
      });
    } catch {
      // 문구는 signOut.isError로 그린다
    }
  };

  const errorKey =
    step === "consent" && save.isError
      ? "consentGate.saveError"
      : step === "withdraw" &&
          deleteAccount.isError &&
          !(deleteAccount.error instanceof RecentLoginRequiredError)
        ? "account.deleteFailed"
        : step === "relogin" && signOut.isError
          ? "consentGate.signOutError"
          : null;
  const errorAlert = errorKey && (
    <Alert variant="destructive" role="alert">
      <AlertDescription>{t(errorKey)}</AlertDescription>
    </Alert>
  );
  const back = (
    <Button
      variant="ghost"
      disabled={busy}
      onClick={() => {
        setStep("consent");
      }}
    >
      {t("consentGate.back")}
    </Button>
  );

  // onOpenChange를 두지 않아 Esc·바깥 클릭으로 닫히지 않는다
  return (
    <AlertDialog open={consented.data === false}>
      <AlertDialogContent>
        {step === "consent" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("consentGate.title")}</AlertDialogTitle>
              <AlertDialogDescription>{t("consentGate.description")}</AlertDialogDescription>
            </AlertDialogHeader>
            <LoginConsent value={consent} onChange={setConsent} />
            {errorAlert}
            <AlertDialogFooter>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setStep("withdraw");
                }}
              >
                {t("consentGate.withdraw")}
              </Button>
              <Button
                disabled={!allAgreed(consent) || busy}
                onClick={() => {
                  save.mutate();
                }}
              >
                {save.isPending && <LoadingIcon size="sm" className="animate-spin" />}
                {t("consentGate.agree")}
              </Button>
            </AlertDialogFooter>
          </>
        )}
        {step === "withdraw" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("consentGate.withdrawTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("consentGate.withdrawBody")}</AlertDialogDescription>
            </AlertDialogHeader>
            {errorAlert}
            <AlertDialogFooter>
              {back}
              <Button variant="destructive" disabled={busy} onClick={() => void onWithdraw()}>
                {deleteAccount.isPending && <LoadingIcon size="sm" className="animate-spin" />}
                {t(
                  deleteAccount.isPending
                    ? "consentGate.withdrawing"
                    : "consentGate.withdrawAction",
                )}
              </Button>
            </AlertDialogFooter>
          </>
        )}
        {step === "relogin" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("account.reloginTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("consentGate.reloginBody")}</AlertDialogDescription>
            </AlertDialogHeader>
            {errorAlert}
            <AlertDialogFooter>
              {back}
              <Button disabled={busy} onClick={() => void onRelogin()}>
                {t("account.reloginAction")}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
