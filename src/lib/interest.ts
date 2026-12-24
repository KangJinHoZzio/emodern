import { INTEREST_STEPS } from "@/config/interest";

const SHORT_TITLE = 3;

function clean(text: string): string {
  return text
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 영화 제목을 사람들이 검색할 만한 말로 바꿉니다. 모든 영화에 같은 규칙을 씁니다.
 * "폭설"처럼 짧은 제목은 영화와 무관한 검색이 섞이므로 "폭설 영화"처럼만 찾습니다.
 */
export function searchKeywords(title: string): string[] {
  const full = clean(title);
  const parts = title
    .split(":")
    .map((part) => clean(part).replace(/^극장판 /, ""))
    // "파트 3"만으로는 어느 영화인지 알 수 없습니다.
    .filter((part) => part && !/^(파트|part)\s*\d+$/i.test(part));
  const names = [full, full.replace(/파트\s*(\d+)$/, "$1"), ...parts];
  const keywords = names.flatMap((name) => {
    const joined = name.replaceAll(" ", "");
    return joined.length <= SHORT_TITLE && !/\d/.test(joined)
      ? [`${name} 영화`, `${joined}영화`, `영화 ${name}`]
      : [name, joined];
  });
  return [...new Set(keywords)].slice(0, 20);
}

/** 네이버의 상대값을 비중(%)으로 바꿉니다. 모두 0이면 null */
export function toShares(ratios: number[]): number[] | null {
  const total = ratios.reduce((sum, ratio) => sum + ratio, 0);
  return total > 0 ? ratios.map((ratio) => (ratio / total) * 100) : null;
}

export function interestStep(share: number) {
  const shown = Math.round(share);
  return INTEREST_STEPS.find(({ min }) => shown >= min) ?? INTEREST_STEPS[4];
}
