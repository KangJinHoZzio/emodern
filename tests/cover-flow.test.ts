import { describe, expect, it } from "vitest";
import { coverOffset, isWrapping, visibleSideCount } from "@/lib/cover-flow";

describe("커버플로우", () => {
  const offsets = (center: number, count: number) =>
    Array.from({ length: count }, (_, index) => coverOffset(index, center, count));

  it("가운데를 기준으로 양쪽에 나누고 끝을 잇는다", () => {
    expect(offsets(0, 5)).toEqual([0, 1, 2, -2, -1]);
    expect(offsets(4, 5)).toEqual([1, 2, -2, -1, 0]);
    expect(offsets(0, 1)).toEqual([0]);
  });
  it("양옆에 같은 수를 보여주고 한 칸씩 움직인다", () => {
    expect([1, 2, 3, 5, 10, 20].map((count) => visibleSideCount(count, 4))).toEqual([
      0, 1, 1, 2, 4, 4,
    ]);
    for (let count = 3; count <= 20; count += 1) {
      for (const step of [-1, 1]) {
        const before = offsets(0, count);
        const after = offsets((step + count) % count, count);
        const wrapping = before.filter((from, index) => isWrapping(from, after[index] ?? 0, count));
        expect(wrapping).toHaveLength(1);
      }
    }
  });
});
