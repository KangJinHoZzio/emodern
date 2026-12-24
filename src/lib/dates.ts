import { RETENTION_WEEKS } from "@/config/metrics";

/** 모든 날짜는 한국 시간(Asia/Seoul) 기준이며 YYYY-MM-DD 문자열로 다룹니다. */
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 한국은 서머타임이 없어 9시간을 더한 뒤 UTC 값으로 읽습니다. */
function toKoreaIso(date: Date): string {
  return new Date(date.getTime() + KOREA_OFFSET_MS).toISOString();
}

export function todayInKorea(now: Date): string {
  return toKoreaIso(now).slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/** from에서 to까지의 일수. to가 더 빠르면 음수 */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** 박스오피스 기준일인 어제 날짜를 반환합니다. */
export function previousDayInKorea(now: Date): string {
  return addDays(todayInKorea(now), -1);
}

/** "12월 23일" 형식 */
export function formatMonthDay(date: string): string {
  const [, month, day] = date.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

/** "12월 23일 기준, 12월 24일 14:05 조회" 형식. 기준일이 없으면 조회 시각만 표시합니다. */
export function formatBasis(baseDate: string | null, fetchedAt: string): string {
  const korea = toKoreaIso(new Date(fetchedAt));
  const fetched = `${formatMonthDay(korea.slice(0, 10))} ${korea.slice(11, 16)} 조회`;
  return baseDate ? `${formatMonthDay(baseDate)} 기준, ${fetched}` : fetched;
}

/** 유지율을 계산할 수 있는 첫날. 개봉 14일째 자료는 그 다음 날 나오고, 하루 더 지난 날부터 공개합니다. */
export function retentionReadyDate(openDate: string): string {
  const lastDay = addDays(openDate, RETENTION_WEEKS.second.toDay - 1);
  const dataPublished = addDays(lastDay, 1);
  return addDays(dataPublished, 1);
}

export function isRetentionReady(openDate: string, now: Date): boolean {
  return todayInKorea(now) >= retentionReadyDate(openDate);
}
