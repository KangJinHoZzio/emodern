import type { BoxOfficeEntry } from "@/types/movie";
import { RETENTION_WEEKS } from "@/config/metrics";

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * 스크린당 관객수 = 하루 관객수 ÷ 같은 날 스크린수, 소수 첫째 자리
 * @returns 스크린수가 0이면 계산할 수 없으므로 null
 */
export function audiencePerScreen({
  audience,
  screens,
}: Pick<BoxOfficeEntry, "audience" | "screens">): number | null {
  return screens > 0 ? roundToTenth(audience / screens) : null;
}

/**
 * 2주차 관객 유지율(%) = 개봉 8~14일 관객수 합계 ÷ 1~7일 합계 × 100, 소수 첫째 자리
 * @param dailyAudience 개봉일부터 14일치. 순위 밖이라 값이 없는 날은 null
 * @returns 하루라도 null이면 0으로 채우지 않고 null("집계 불가")
 */
export function secondWeekRetention(dailyAudience: readonly (number | null)[]): number | null {
  const { first, second } = RETENTION_WEEKS;
  if (dailyAudience.length !== second.toDay) return null;

  const days = dailyAudience.filter((audience) => audience !== null);
  if (days.length !== dailyAudience.length) return null;

  const firstWeek = sum(days.slice(first.fromDay - 1, first.toDay));
  const secondWeek = sum(days.slice(second.fromDay - 1, second.toDay));
  return firstWeek > 0 ? roundToTenth((secondWeek / firstWeek) * 100) : null;
}
