import { MATCH_TOLERANCE, MATCH_WEIGHTS, RERELEASE } from "@/config/matching";
import { daysBetween } from "@/lib/dates";
import type { MatchCandidate, MatchCriterion, ReviewReason } from "@/types/matching";
import type { KobisMovie, TmdbMovie } from "@/types/movie";

function normalizeTitle(title: string): string {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** 발음 기호를 떼는 것만으로는 기본 글자가 되지 않는 라틴 문자 */
const LATIN_LETTERS: Record<string, string> = {
  ł: "l",
  ø: "o",
  đ: "d",
  ð: "d",
  ı: "i",
  æ: "ae",
  œ: "oe",
  ß: "ss",
};

/**
 * 성과 이름의 순서, 띄어쓰기, 붙임표 차이를 무시하기 위해 단어 순서를 돌린 형태를 모두 만듭니다.
 * 예: "BONG Joon Ho"와 "Bong Joon-ho", "Joonho Bong"은 같은 이름입니다.
 */
function nameForms(name: string): string[] {
  const words = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[łøđðıæœß]/g, (letter) => LATIN_LETTERS[letter] ?? letter)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return words.map((_, index) => [...words.slice(index), ...words.slice(0, index)].join(""));
}

function overlaps(a: string[], b: string[]): boolean {
  return a.some((value) => b.includes(value));
}

function isWithin(a: number | null, b: number | null, tolerance: number): boolean {
  return a !== null && b !== null && Math.abs(a - b) <= tolerance;
}

function isRerelease(kobis: KobisMovie, tmdb: TmdbMovie): boolean {
  const { openDate, productionYear } = kobis;
  if (!openDate) return false;
  const yearsLate = productionYear === null ? 0 : Number(openDate.slice(0, 4)) - productionYear;
  const [firstRelease] = tmdb.koreaReleaseDates;
  return (
    yearsLate >= RERELEASE.yearsAfterProduction ||
    (firstRelease !== undefined &&
      daysBetween(firstRelease, openDate) > RERELEASE.daysAfterFirstRelease)
  );
}

/** 여섯 항목을 MATCH_WEIGHTS와 MATCH_TOLERANCE로 채점합니다. 만점은 100점입니다. */
export function scoreCandidate(kobis: KobisMovie, tmdb: TmdbMovie): MatchCandidate {
  const titles = (values: (string | null)[]) =>
    values.flatMap((value) => (value ? [normalizeTitle(value)] : [])).filter(Boolean);
  const kobisDirectors = kobis.directors.flatMap(({ name, nameEn }) =>
    [name, nameEn ?? ""].flatMap(nameForms),
  );
  const tmdbDirectors = tmdb.directors.flatMap(nameForms);
  const { openDate } = kobis;

  const matches: Record<MatchCriterion, boolean> = {
    openDate:
      openDate !== null &&
      tmdb.koreaReleaseDates.some(
        (date) => Math.abs(daysBetween(date, openDate)) <= MATCH_TOLERANCE.openDateDays,
      ),
    director: overlaps(kobisDirectors, tmdbDirectors),
    country: overlaps(kobis.countries, tmdb.countries),
    title: overlaps(
      titles([kobis.title, kobis.titleEn, kobis.titleOriginal]),
      titles([tmdb.titleKo, tmdb.titleEn, tmdb.titleOriginal]),
    ),
    productionYear: isWithin(
      kobis.productionYear,
      tmdb.releaseYear,
      MATCH_TOLERANCE.productionYears,
    ),
    runtime: isWithin(kobis.runtimeMinutes, tmdb.runtimeMinutes, MATCH_TOLERANCE.runtimeMinutes),
  };
  const points = (criterion: MatchCriterion) => (matches[criterion] ? MATCH_WEIGHTS[criterion] : 0);
  const breakdown: Record<MatchCriterion, number> = {
    openDate: points("openDate"),
    director: points("director"),
    country: points("country"),
    title: points("title"),
    productionYear: points("productionYear"),
    runtime: points("runtime"),
  };

  // 한쪽에 정보가 없으면 불일치가 아니라 0점으로만 처리합니다.
  const reviewReasons: ReviewReason[] = [];
  if (!matches.director && kobisDirectors.length > 0 && tmdbDirectors.length > 0) {
    reviewReasons.push("director");
  }
  if (!matches.country && kobis.countries.length > 0 && tmdb.countries.length > 0) {
    reviewReasons.push("country");
  }
  if (isRerelease(kobis, tmdb)) reviewReasons.push("rerelease");

  return {
    tmdbId: tmdb.tmdbId,
    total: Object.values(breakdown).reduce((sum, value) => sum + value, 0),
    breakdown,
    reviewReasons,
  };
}
