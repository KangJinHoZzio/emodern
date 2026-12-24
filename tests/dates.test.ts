import { describe, expect, it } from "vitest";
import { formatBasis, isRetentionReady, previousDayInKorea, retentionReadyDate } from "@/lib/dates";

describe("한국 시간 날짜", () => {
  it("한국 자정이 지나면 기준일이 바뀐다", () => {
    expect(previousDayInKorea(new Date("2026-12-23T14:59:59Z"))).toBe("2026-12-22");
    expect(previousDayInKorea(new Date("2026-12-23T15:00:00Z"))).toBe("2026-12-23");
  });
  it("연도가 바뀌는 날을 처리한다", () => {
    expect(previousDayInKorea(new Date("2027-01-01T03:00:00Z"))).toBe("2026-12-31");
  });
  it("기준일과 조회 시각을 한국 시간으로 표시한다", () => {
    expect(formatBasis("2026-12-23", "2026-12-24T05:05:00Z")).toBe(
      "12월 23일 기준, 12월 24일 14:05 조회",
    );
    expect(formatBasis(null, "2026-12-24T05:05:00Z")).toBe("12월 24일 14:05 조회");
  });
});

describe("유지율 공개 시점", () => {
  // 12월 1일 개봉 → 14일째는 14일 → 자료는 15일 → 공개는 16일
  it("개봉 14일째 자료가 나온 다음 날부터 켠다", () => {
    expect(retentionReadyDate("2026-12-01")).toBe("2026-12-16");
    expect(isRetentionReady("2026-12-01", new Date("2026-12-15T14:59:59Z"))).toBe(false);
    expect(isRetentionReady("2026-12-01", new Date("2026-12-15T15:00:00Z"))).toBe(true);
  });
});
