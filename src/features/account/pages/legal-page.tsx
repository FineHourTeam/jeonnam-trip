// 서비스 이용약관·개인정보 처리방침 화면 — 로그인 없이 누구나 볼 수 있다.
// 본문은 화면 언어를 따른다: 한국어 원문(lib/legal.ts), 영어·일본어 번역본(lib/legal-en.ts·legal-ja.ts).
import { useTranslation } from "react-i18next";
import { Seo } from "@/components/Seo";
import { PRIVACY, TERMS } from "../lib/legal";
import { PRIVACY_EN, TERMS_EN } from "../lib/legal-en";
import { PRIVACY_JA, TERMS_JA } from "../lib/legal-ja";

const DOCS = {
  ko: { terms: TERMS, privacy: PRIVACY },
  en: { terms: TERMS_EN, privacy: PRIVACY_EN },
  ja: { terms: TERMS_JA, privacy: PRIVACY_JA },
} as const;

export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { t, i18n } = useTranslation();
  const lang = (["en", "ja"] as const).find((l) => i18n.language.startsWith(l)) ?? "ko";
  const doc = DOCS[lang][kind];
  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10">
      <Seo title={doc.title} description={`머물전남 ${doc.title}`} />
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">{doc.title}</h1>
        <p className="text-muted-foreground text-sm">
          {t("legal.effectiveDate", { date: doc.effectiveDate })}
        </p>
        {lang !== "ko" && (
          <p className="text-muted-foreground text-sm">{t("legal.translationNote")}</p>
        )}
      </header>
      {doc.sections.map((s) => (
        <div key={s.heading} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{s.heading}</h2>
          {s.body.map((b, i) =>
            typeof b === "string" ? (
              <p key={i} className="leading-relaxed">
                {b}
              </p>
            ) : (
              <ul key={i} className="flex list-disc flex-col gap-1 pl-5 leading-relaxed">
                {b.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ),
          )}
        </div>
      ))}
    </section>
  );
}
