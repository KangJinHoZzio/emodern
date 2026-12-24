const count = new Intl.NumberFormat("ko-KR");
const tenth = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatCount(value: number): string {
  return count.format(value);
}

/** 소수 첫째 자리까지 항상 표시합니다. 예: 100.0 */
export function formatTenth(value: number): string {
  return tenth.format(value);
}
