import { describe, expect, it } from "vitest";
import { describeResults, isAllYears, parseSearchQuery, searchHref } from "@/lib/search";

const parse = (params: Record<string, string | string[]>) => parseSearchQuery(params, 2026);

describe("검색 조건", () => {
  it("조건이 없으면 최근 개봉작의 첫 쪽이다", () => {
    expect(parse({})).toEqual({ by: "title", text: "", years: "recent", starts: [] });
  });
  it("잘못된 연도와 쪽은 기본값으로 바꾼다", () => {
    for (const year of ["1999", "2027", "2019.5", "", "가"]) {
      expect(parse({ year }).years).toBe("recent");
    }
    const tooMany = Array.from({ length: 500 }, (_, index) => index + 1).join(".");
    for (const from of ["0", "-1", "20.", "20.20", "63.20", "가", "1e9", "99999999", tooMany]) {
      expect(parse({ from }).starts).toEqual([]);
    }
    expect(parse({ year: "2000" }).years).toBe(2000);
    expect(parse({ year: "2026" }).years).toBe(2026);
  });
  it("예전 전체 보기 주소는 기본 목록이나 전체 기간 검색으로 연다", () => {
    expect(parse({ year: "all" })).toEqual(parse({}));
    const query = parse({ year: "all", q: "가" });
    expect(query).toEqual(parse({ q: "가" }));
    expect([isAllYears(query), isAllYears(parse({}))]).toEqual([true, false]);
    expect(isAllYears(parse({ q: "가", year: "2010" }))).toBe(false);
  });
  it("결과의 범위와 순서를 밝힌다", () => {
    const page = { total: 3_000, isTotalWithAdult: true, order: "newest", isCapped: true } as const;
    const some = { ...page, total: 593, isCapped: false };
    expect(describeResults(parse({}), page)).toBe("최근 개봉작 · 최신순 3,000편 중 성인물 제외");
    expect(describeResults(parse({ year: "2010" }), some)).toBe(
      "2010년 개봉작 · 성인물 제외 전 593편 · 최신순",
    );
    expect(describeResults(parse({ q: "가" }), { ...some, isTotalWithAdult: false })).toBe(
      "전체 기간에서 찾은 결과 · 593편 · 최신순",
    );
    expect(describeResults(parse({ q: "가" }), { ...some, order: "kobis" })).toContain("KOBIS 순서");
    expect(describeResults(parse({ year: "upcoming" }), { ...some, order: "soonest" })).toBe(
      "개봉 예정작 · 성인물 제외 전 593편 · 가까운 개봉일순",
    );
  });
  it("쪽을 옮겨도 조건을 유지한다", () => {
    const query = parse({ by: "director", q: " 가 & 나 ", year: "2019", from: "20.63" });
    const url = new URL(searchHref(query, [...query.starts, 97]), "http://localhost");
    expect(parse(Object.fromEntries(url.searchParams))).toEqual({ ...query, starts: [20, 63, 97] });
  });
});
