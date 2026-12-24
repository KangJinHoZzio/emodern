/** KOBIS 표기가 표준 한국어 국가명과 다른 경우 */
const KOBIS_NAMES: Record<string, string> = {
  KR: "한국",
  HK: "홍콩",
  MO: "마카오",
  ZA: "남아프리카공화국",
};

const names = new Intl.DisplayNames(["ko"], { type: "region" });

/** TMDB의 두 글자 국가 코드를 KOBIS 국가명으로 바꿉니다. */
export function countryNameFromIso(code: string): string {
  try {
    return KOBIS_NAMES[code] ?? names.of(code) ?? code;
  } catch {
    return code;
  }
}
