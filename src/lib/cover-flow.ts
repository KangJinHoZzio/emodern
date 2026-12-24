/** 가운데 포스터에서 떨어진 칸 수. 음수는 왼쪽, 양수는 오른쪽이며 양 끝은 이어집니다. */
export function coverOffset(index: number, center: number, count: number): number {
  const half = Math.floor(count / 2);
  return ((((index - center + half) % count) + count) % count) - half;
}

/** 가운데 양옆에 똑같이 보여줄 포스터 수 */
export function visibleSideCount(count: number, max: number): number {
  if (count < 2) return 0;
  return Math.max(1, Math.min(max, Math.ceil(count / 2) - 1));
}

/** 한쪽 끝에서 반대쪽 끝으로 건너가는지. 화면을 가로지르지 않고 사라졌다 나타나게 할 때 씁니다. */
export function isWrapping(from: number, to: number, count: number): boolean {
  return Math.abs(to - from) > count / 2;
}
