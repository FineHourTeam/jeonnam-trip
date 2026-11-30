// 필수 동의 체크 목록 — 만 14세 이상·서비스 이용약관·개인정보 수집·이용. 동의 팝업(consent-gate)이 쓰고, 셋 다 체크해야 저장할 수 있다.
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { paths } from "@/app/paths";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { allAgreed, type Consent, NO_CONSENT } from "../lib/legal";

const ALL_CONSENT: Consent = { age: true, terms: true, privacy: true };

const ITEMS = [
  { key: "age", labelKey: "login.consent.age" },
  {
    key: "terms",
    labelKey: "login.consent.terms",
    doc: { to: paths.terms, viewKey: "login.consent.viewTerms" },
  },
  {
    key: "privacy",
    labelKey: "login.consent.privacy",
    doc: { to: paths.privacy, viewKey: "login.consent.viewPrivacy" },
  },
] as const;

export function LoginConsent({
  value,
  onChange,
}: {
  value: Consent;
  onChange: (next: Consent) => void;
}) {
  const { t } = useTranslation("account");
  return (
    <fieldset className="border-border flex flex-col rounded-lg border px-4 py-1">
      <legend className="sr-only">{t("login.consent.legend")}</legend>
      <div className="flex min-h-12 items-center gap-3">
        <Checkbox
          id="consent-all"
          checked={allAgreed(value)}
          onCheckedChange={(v) => {
            onChange(v === true ? ALL_CONSENT : NO_CONSENT);
          }}
        />
        <Label htmlFor="consent-all" className="flex-1 py-3 font-semibold">
          {t("login.consent.all")}
        </Label>
      </div>
      <Separator />
      {ITEMS.map((item) => (
        <div key={item.key} className="flex min-h-11 items-center gap-3">
          <Checkbox
            id={`consent-${item.key}`}
            checked={value[item.key]}
            onCheckedChange={(v) => {
              onChange({ ...value, [item.key]: v === true });
            }}
          />
          <Label
            htmlFor={`consent-${item.key}`}
            className="flex-1 gap-2 py-3 leading-snug font-normal"
          >
            <span className="text-primary font-semibold">{t("login.consent.required")}</span>
            {t(item.labelKey)}
          </Label>
          {"doc" in item && (
            <Link
              to={item.doc.to}
              target="_blank"
              rel="noopener"
              aria-label={t(item.doc.viewKey)}
              className="text-muted-foreground hover:text-foreground shrink-0 px-1 py-3 text-sm underline underline-offset-2"
            >
              {t("login.consent.view")}
            </Link>
          )}
        </div>
      ))}
    </fieldset>
  );
}
