// 필수 동의 팝업 — 로그인한 사람에게 동의 기록이 없으면 띄운다 (앱 레이아웃이 붙인다).
// 동의를 저장해야 닫히고, 동의하지 않으면 로그아웃한다. 기록을 읽지 못하면 띄우지 않고 다음 접속 때 다시 확인한다.
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
import { useConsented, useSaveConsent, useSignOut } from "../hooks/use-auth-actions";
import { allAgreed, NO_CONSENT } from "../lib/legal";
import { LoginConsent } from "./login-consent";

export function ConsentGate({ uid }: { uid: string }) {
  const { t } = useTranslation("account");
  const consented = useConsented(uid);
  const save = useSaveConsent(uid);
  const signOut = useSignOut();
  const [consent, setConsent] = useState(NO_CONSENT);
  const busy = save.isPending || signOut.isPending;
  const errorKey = save.isError
    ? "consentGate.saveError"
    : signOut.isError
      ? "consentGate.signOutError"
      : null;

  // onOpenChange를 두지 않아 Esc·바깥 클릭으로 닫히지 않는다
  return (
    <AlertDialog open={consented.data === false}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("consentGate.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("consentGate.description")}</AlertDialogDescription>
        </AlertDialogHeader>
        <LoginConsent value={consent} onChange={setConsent} />
        {errorKey && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{t(errorKey)}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              signOut.mutate();
            }}
          >
            {t("consentGate.decline")}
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
      </AlertDialogContent>
    </AlertDialog>
  );
}
