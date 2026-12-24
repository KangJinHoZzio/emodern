import { describe, expect, it } from "vitest";
import { audiencePerScreen, secondWeekRetention } from "@/lib/metrics";

describe("스크린당 관객수", () => {
  it("120,000명 ÷ 1,200개 = 100.0명", () => {
    expect(audiencePerScreen({ audience: 120_000, screens: 1_200 })).toBe(100);
  });
  it("소수 첫째 자리로 반올림한다", () => {
    expect(audiencePerScreen({ audience: 200, screens: 3 })).toBe(66.7);
  });
  it("스크린수가 0이면 계산하지 않는다", () => {
    expect(audiencePerScreen({ audience: 10, screens: 0 })).toBeNull();
  });
});

describe("2주차 관객 유지율", () => {
  const week = (audience: number) => Array<number>(7).fill(audience);

  it("420,000명 ÷ 700,000명 = 60.0%", () => {
    expect(secondWeekRetention([...week(100_000), ...week(60_000)])).toBe(60);
  });
  it("7일째는 1주차, 8일째는 2주차로 센다", () => {
    const days = Array<number>(14).fill(0);
    days[6] = 100;
    days[7] = 50;
    expect(secondWeekRetention(days)).toBe(50);
  });
  it("소수 첫째 자리로 반올림한다", () => {
    expect(secondWeekRetention([...week(3), ...week(2)])).toBe(66.7);
  });
  it("14일 중 하루라도 자료가 없으면 집계 불가로 처리한다", () => {
    const days: (number | null)[] = [...week(100), ...week(60)];
    days[11] = null;
    expect(secondWeekRetention(days)).toBeNull();
  });
  it("14일치가 아니면 계산하지 않는다", () => {
    expect(secondWeekRetention(week(100))).toBeNull();
  });
  it("1주차 관객이 0명이면 계산하지 않는다", () => {
    expect(secondWeekRetention([...week(0), ...week(60)])).toBeNull();
  });
});
