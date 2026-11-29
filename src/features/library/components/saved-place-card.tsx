// S06 저장한 장소 카드 — 대표 사진(없으면 자리표시), 종류·지역, 한 줄 소개·오늘 영업·짧은 주소, 확인 필요 상태, 개인 태그·메모, 이 장소를 연결한 SNS 원문, 선택·고치기·저장 해제.
import { photoFit } from "@/shared/lib/photo";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { paths } from "@/app/paths";
import { MoreIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { hoursUnknown } from "@/features/places";
import type { OpeningHours, TimeRange } from "@/shared/domain";
import { placeText } from "@/shared/lib/content-text";
import { dayOfWeek, todayKst } from "@/shared/lib/date";
import { safeHttpUrl } from "@/shared/lib/format";
import { entryName, type LibraryEntry } from "../lib/library";

/** 오늘(KST) 영업 구간 — 날짜 예외 우선. null = 미확인, [] = 휴무 */
function todayRanges(hours: OpeningHours): TimeRange[] | null {
  const today = todayKst();
  return hours.exceptions.find((e) => e.date === today)?.ranges ?? hours.weekly[dayOfWeek(today)];
}

/** 한국어 주소의 시군 다음 읍·면·동까지 ("전라남도 영광군 영광읍 …" → "영광군 영광읍"). 못 찾으면 null */
function shortAddress(address: string | undefined): string | null {
  const words = (address ?? "")
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(전라남도|전남|전남도)$/.test(w));
  const end = words.findIndex((w) => /[읍면동]$/.test(w));
  return end > 0 && end <= 2 ? words.slice(0, end + 1).join(" ") : null;
}

interface SavedPlaceCardProps {
  entry: LibraryEntry;
  selected: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

export function SavedPlaceCard({
  entry,
  selected,
  onToggle,
  onEdit,
  onRemove,
}: SavedPlaceCardProps) {
  const { t, i18n } = useTranslation("library");
  const { place, custom, saved } = entry;
  const missing = !place && !custom;
  const name = entryName(entry, i18n.language);
  const location = place?.location ?? custom?.location ?? null;
  const noHours = place ? hoursUnknown(place.hours) : true;
  const text = place ? placeText(place, i18n.language) : null;
  const ranges = place && !noHours ? todayRanges(place.hours) : null;
  const todayHours = ranges
    ? ranges.length === 0
      ? t("card.todayClosed")
      : t("card.today", { ranges: ranges.map((r) => `${r.open}~${r.close}`).join(", ") })
    : null;
  const address = shortAddress(text ? text.address : custom?.address);
  // 개인 장소·볼 수 없는 장소는 사진이 없다 — 장소 목록 카드(PlaceCard)와 같은 자리표시를 쓴다
  const photo = place?.photos[0];
  const thumb = photo ? (
    <img
      src={photo}
      alt=""
      loading="lazy"
      className={`size-20 shrink-0 rounded-md ${photoFit(photo)}`}
    />
  ) : (
    <div className="bg-background-subtle text-muted-foreground flex size-20 shrink-0 items-center justify-center rounded-md p-1 text-center text-xs">
      {t("card.noPhoto")}
    </div>
  );

  return (
    <div className="border-border bg-card text-card-foreground flex items-start gap-3 rounded-lg border p-3">
      {place ? (
        <Link
          to={paths.placeDetail(place.id)}
          tabIndex={-1}
          aria-hidden
          className="shrink-0 rounded-md"
        >
          {thumb}
        </Link>
      ) : (
        thumb
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-muted-foreground text-xs">
          {[
            entry.category
              ? t(`placeCategory.${entry.category}`, { ns: "common" })
              : t("card.noCategory"),
            entry.sigun ? t(`sigun.${entry.sigun}`, { ns: "common" }) : t("noSigun"),
            custom ? t("linked.custom") : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {place ? (
          <Link
            to={paths.placeDetail(place.id)}
            className="font-medium text-pretty underline-offset-4 hover:underline"
          >
            {name}
          </Link>
        ) : (
          <p className="font-medium text-pretty">{name}</p>
        )}
        {text?.summary && (
          <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed">
            {text.summary}
          </p>
        )}
        {(todayHours ?? address) && (
          <p className="text-muted-foreground text-xs">
            {[todayHours, address].filter(Boolean).join(" · ")}
          </p>
        )}
        {missing ? (
          <p className="text-muted-foreground text-sm">{t("card.missing")}</p>
        ) : (
          (noHours || !location) && (
            <div className="flex flex-wrap gap-1.5">
              {noHours && <Badge variant="outline">{t("card.hoursUnknown")}</Badge>}
              {!location && <Badge variant="outline">{t("card.noLocation")}</Badge>}
            </div>
          )
        )}
        {saved.tags.length > 0 && (
          <p className="text-muted-foreground text-sm">
            {saved.tags.map((tag) => `#${tag}`).join(" ")}
          </p>
        )}
        {saved.memo && (
          <p className="line-clamp-3 text-sm leading-relaxed whitespace-pre-line">{saved.memo}</p>
        )}
        {entry.links.length > 0 && (
          <ul className="flex flex-col gap-1">
            {entry.links.map((l) => {
              const href = safeHttpUrl(l.url);
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-x-2 text-sm">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {t("card.viewSource", { platform: t(`platform.${l.platform}`) })}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">{t("card.badUrl")}</span>
                  )}
                  <Link
                    to={paths.snsEdit(l.id)}
                    className="text-muted-foreground underline-offset-4 hover:underline"
                  >
                    {t("card.editLink")}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex flex-col items-center gap-2">
        <Checkbox
          checked={selected}
          disabled={missing}
          onCheckedChange={onToggle}
          aria-label={t("card.select", { name })}
          className="size-5"
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t("card.more", { name })}>
              <MoreIcon size="sm" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>{t("card.editTags")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={onRemove}>{t("card.unsave")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
