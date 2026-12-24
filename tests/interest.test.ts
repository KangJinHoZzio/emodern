import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEGMENTS } from "@/config/interest";
import { interestStep, searchKeywords, toShares } from "@/lib/interest";
import { countSatisfaction, toExcerpt } from "@/lib/reviews";
import { streamInterest } from "@/server/movies";
import type { Review } from "@/types/movie";

describe("검색어 만들기", () => {
  it("부제와 띄어쓰기를 나눠 찾는다", () => {
    expect(searchKeywords("가상전사: 최후의날")).toEqual([
      "가상전사 최후의날",
      "가상전사최후의날",
      "가상전사",
      "최후의날",
    ]);
  });
  it("짧은 제목은 영화를 붙여서만 찾는다", () => {
    expect(searchKeywords("폭설")).toEqual(["폭설 영화", "폭설영화", "영화 폭설"]);
  });
  it("파트 번호만으로는 찾지 않는다", () => {
    const keywords = searchKeywords("듄: 파트 3");
    expect(keywords).toEqual(expect.arrayContaining(["듄 파트 3", "듄파트3", "듄 3", "듄 영화"]));
    expect(keywords).not.toContain("파트 3");
    expect(keywords).not.toContain("듄");
  });
});

describe("검색 관심도", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-24T03:00:00Z") });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("DATA_MODE", "live");
    for (const key of ["KOBIS_API_KEY", "NAVER_CLIENT_ID", "NAVER_CLIENT_SECRET"]) {
      vi.stubEnv(key, "test");
    }
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (input, init) => {
      if (String(input).includes("kobis")) {
        const dailyBoxOfficeList = Array.from({ length: 7 }, (_, index) => ({
          rank: String(index + 1),
          movieCd: `2026000${index}`,
          movieNm: `가상 영화 ${index}`,
          audiCnt: "1",
        }));
        return Response.json({ boxOfficeResult: { dailyBoxOfficeList } });
      }
      const { gender, ages } = JSON.parse(String(init?.body));
      if (gender === "m" && ages[0] === "2") return Response.json({ results: [] });
      // 순서를 바꿔 돌려줘도 이름으로 짝을 맞춰야 합니다.
      return Response.json({
        results: [
          { title: "1", data: [{ period: "d", ratio: 20 }] },
          { title: "0", data: [{ period: "d", ratio: 50 }, { period: "e", ratio: 10 }] },
        ],
      });
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("이 영화를 맨 앞에 두고 층마다 한 번씩 저장 없이 조회한다", async () => {
    const [head, ...rows] = await Array.fromAsync(streamInterest("20260003"));
    expect(head).toMatchObject({ from: "2026-12-17", to: "2026-12-23" });
    const codes = head && "movies" in head ? head.movies.map((movie) => movie.kobisMovieCd) : [];
    expect(codes).toEqual(["20260003", "20260000", "20260001", "20260002", "20260004"]);
    expect(rows).toHaveLength(SEGMENTS.length);
    expect(rows[0]).toEqual({ segment: "f13", shares: [75, 25, 0, 0, 0] });
    expect(rows).toContainEqual({ segment: "m13", shares: null });
    expect(fetchMock).toHaveBeenCalledTimes(11);
    for (const [, init] of fetchMock.mock.calls) expect(init).toMatchObject({ cache: "no-store" });
  });
  it("비중과 색 단계를 계산한다", () => {
    expect(toShares([0, 0])).toBeNull();
    expect(interestStep(59.6).min).toBe(60);
    expect(interestStep(0).min).toBe(0);
  });
});

describe("관람 만족도", () => {
  it("리뷰의 서식과 주소를 빼고 자른다", () => {
    expect(toExcerpt("**Good** <b>film</b>\n\n[link](https://a.b) https://c.d end")).toBe(
      "Good film link end",
    );
    expect([...toExcerpt("가".repeat(500))]).toHaveLength(181);
  });
  it("점수를 매긴 리뷰만 센다", () => {
    const reviews = [10, 7, 6.5, 5, 4, null].map((score) => ({ score }) as Review);
    expect(countSatisfaction(reviews)).toEqual({ total: 5, good: 2, fair: 2, bad: 1 });
  });
});
