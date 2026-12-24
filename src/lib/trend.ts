import { REGION_STEPS } from "@/config/regions";
import { addDays, daysBetween } from "@/lib/dates";
import type { BoxOfficeEntry, Trend } from "@/types/movie";

const MIN_DAYS = 14;

/** 기준일이 있는 달의 1일부터 기준일까지. 월초라 짧으면 최근 14일로 늘립니다. */
export function trendDates(baseDate: string): string[] {
  const monthStart = `${baseDate.slice(0, 8)}01`;
  const twoWeeksAgo = addDays(baseDate, 1 - MIN_DAYS);
  const start = monthStart < twoWeeksAgo ? monthStart : twoWeeksAgo;
  return Array.from({ length: daysBetween(start, baseDate) + 1 }, (_, index) =>
    addDays(start, index),
  );
}

export function buildTrend(
  kobisMovieCd: string,
  dates: string[],
  days: BoxOfficeEntry[][],
): Omit<Trend, "fetchedAt"> {
  const titles = new Map(days.flat().map((entry) => [entry.kobisMovieCd, entry.title]));
  const entriesOf = (code: string) =>
    days.map((entries) => entries.find((entry) => entry.kobisMovieCd === code));
  const own = entriesOf(kobisMovieCd);
  return {
    dates,
    audience: own.map((entry) => entry?.audience ?? null),
    totalAudience: own.map((entry) => entry?.totalAudience ?? null),
    movies: [...titles].map(([code, title]) => ({
      kobisMovieCd: code,
      title,
      ranks: entriesOf(code).map((entry) => entry?.rank ?? null),
    })),
  };
}

/** 순위 자료가 없는 날의 표시 */
export function missingLabel(date: string, openDate: string): string {
  return date < openDate ? "개봉 전" : "10위 밖";
}

/** null에서 끊어 이어진 구간끼리 묶습니다. 순위 밖인 날을 선으로 잇지 않기 위해서입니다. */
export function toSegments(values: (number | null)[]): { index: number; value: number }[][] {
  const segments: { index: number; value: number }[][] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    const last = segments.at(-1);
    if (last?.at(-1)?.index === index - 1) last.push({ index, value });
    else segments.push([{ index, value }]);
  });
  return segments;
}

export function isWeekend(date: string): boolean {
  return [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
}

/** 가장 큰 값을 담는 눈금 간격. 눈금은 2~4개가 됩니다. */
export function niceStep(max: number): number {
  const unit = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  const step = [0.25, 0.5, 1, 2, 2.5, 5].find((size) => max / (size * unit) <= 4) ?? 5;
  return Math.max(1, step * unit);
}

/** 화면에 적는 소수 첫째 자리 값과 색 단계가 어긋나지 않게 반올림한 뒤 고릅니다. */
export function regionColor(share: number): string {
  const shown = Math.round(share * 10) / 10;
  return (REGION_STEPS.find(({ min }) => shown >= min) ?? REGION_STEPS[REGION_STEPS.length - 1]!)
    .color;
}
