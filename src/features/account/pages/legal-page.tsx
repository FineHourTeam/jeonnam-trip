// 서비스 이용약관·개인정보 처리방침 화면 — 로그인 없이 누구나 볼 수 있다. 본문은 lib/legal.ts(한국어만).
import { useTranslation } from "react-i18next";
import { Seo } from "@/components/Seo";
import { PRIVACY, TERMS } from "../lib/legal";

export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { t, i18n } = useTranslation();
  const doc = kind === "terms" ? TERMS : PRIVACY;
  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10">
      <Seo title={doc.title} description={`머물전남 ${doc.title}`} />
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">{doc.title}</h1>
        <p className="text-muted-foreground text-sm">
          {t("legal.effectiveDate", { date: doc.effectiveDate })}
        </p>
        {i18n.language !== "ko" && (
          <p className="text-muted-foreground text-sm">{t("legal.koreanOnly")}</p>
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
