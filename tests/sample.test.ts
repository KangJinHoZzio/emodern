import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sample from "@data/sample/movies.json";
import { loadRetention } from "@/server/movies";
import {
  getSampleBoxOffice,
  getSampleKobisMovie,
  getSampleNews,
  getSampleReviews,
  getSampleTmdbMovie,
  getSampleTrailers,
  searchSampleMovies,
} from "@/server/sample/client";
import type { SearchQuery } from "@/types/movie";

const now = new Date("2026-12-24T03:00:00Z");

describe("샘플 데이터", () => {
  it("평점은 10점 안쪽이고 평은 가상으로 표시하며 링크가 없다", () => {
    for (const { movieCd } of sample.movies) {
      const score = getSampleTmdbMovie(movieCd, now)?.data.score;
      if (!score) continue;
      expect(score.average).toBeGreaterThan(0);
      expect(score.average).toBeLessThanOrEqual(10);
      expect(score.votes).toBeGreaterThanOrEqual(10);
    }
    for (const review of getSampleReviews(now).reviews) {
      expect(review.excerpt).toContain("[가상 평]");
      expect(review.url).toBe("");
    }
  });
  it("예고편은 가상으로 표시하고 그림 파일이 모두 있다", () => {
    const { trailer, officialTrailers } = getSampleTrailers();
    expect(officialTrailers).toHaveLength(4);
    for (const item of [trailer, ...officialTrailers]) {
      expect(item?.name).toContain("[가상]");
      expect(existsSync(`public/sample/trailers/${item?.youtubeId}.svg`)).toBe(true);
    }
  });
  it("뉴스는 가상 기사로 표시하고 링크를 넣지 않는다", () => {
    const news = getSampleNews("가상 영화", now);
    if (news.status !== "loaded") throw new Error("뉴스가 없습니다");
    expect(news.items.length).toBeGreaterThan(0);
    for (const item of news.items) {
      expect(item.titleHtml).toContain("[가상 기사]");
      expect(item.url).toBe("");
    }
  });
  it("전일 기준 순위 10편을 관객수 순서로 준다", () => {
    const { data, baseDate, source } = getSampleBoxOffice(now);
    expect(baseDate).toBe("2026-12-23");
    expect(source).toBe("sample");
    expect(data.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const audiences = data.map((entry) => entry.audience);
    expect(audiences).toEqual([...audiences].sort((a, b) => b - a));
  });
  it("개봉 14일 이내 영화는 전일 관객수가 일별 관객수와 같다", () => {
    for (const movie of sample.movies) {
      const day = movie.openedDaysBeforeBase;
      expect(movie.dailyAudience).toHaveLength(Math.max(0, Math.min(day + 1, 14)));
      if (movie.boxOffice && day < 14) {
        expect(movie.dailyAudience[day]).toBe(movie.boxOffice.audience);
      }
    }
  });
  it("없는 영화와 연결되지 않은 영화를 구분한다", () => {
    expect(getSampleKobisMovie("NONE", now)).toBeNull();
    expect(getSampleKobisMovie("SAMPLE05", now)).not.toBeNull();
    expect(getSampleTmdbMovie("SAMPLE05", now)).toBeNull();
  });
  it("표시할 감독과 배우가 모두 인물 목록에 있다", () => {
    const names = sample.people.map((person) => person.name);
    for (const movie of sample.movies.filter(({ tmdb }) => tmdb)) {
      expect(names).toEqual(expect.arrayContaining(movie.directors.map(({ name }) => name)));
      expect(names).toEqual(expect.arrayContaining(movie.tmdb?.leads ?? []));
    }
  });
  it("띄어쓰기와 대소문자에 관계없이 영화명과 감독명을 찾는다", () => {
    const codes = (by: "title" | "director", text: string) =>
      searchSampleMovies({ by, text, years: "recent", starts: [] }, now).data.movies.map(
        (movie) => movie.kobisMovieCd,
      );
    expect(codes("title", "달빛우체국")).toEqual(["SAMPLE01"]);
    expect(codes("title", "PAPER planet")).toEqual(["SAMPLE06"]);
    expect(codes("title", sample.movies.find(({ movieCd }) => movieCd === "SAMPLE18")?.title ?? "")).toEqual(["SAMPLE18"]);
    expect(codes("director", "가온")).toEqual(["SAMPLE13", "SAMPLE01", "SAMPLE08", "SAMPLE17"]);
    expect(codes("title", "가온")).toEqual([]);
  });
  it("개봉연도로 거르고 최근 개봉 순서로 준다", () => {
    const search = (years: SearchQuery["years"], starts: number[] = []) =>
      searchSampleMovies({ by: "title", text: "", years, starts }, now).data;
    const codes = (years: SearchQuery["years"]) =>
      search(years).movies.map((movie) => movie.kobisMovieCd);
    expect(codes("upcoming")).toEqual(["SAMPLE13"]);
    expect(codes("recent")).not.toContain("SAMPLE13");
    expect(codes("recent")).not.toContain("SAMPLE18");
    expect(codes(2019)).toEqual(["SAMPLE14"]);
    expect(search("recent", [20])).toMatchObject({ total: 16, movies: [] });
  });
});

describe("샘플 유지율", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now });
    vi.stubEnv("DATA_MODE", "sample");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("계산 가능, 집계 불가, 공개 전, 없는 영화를 구분한다", async () => {
    expect(await loadRetention("SAMPLE02")).toMatchObject({ status: "done", percent: 60 });
    expect(await loadRetention("SAMPLE09")).toMatchObject({ status: "done", percent: null });
    expect(await loadRetention("SAMPLE01")).toEqual({ status: "notReady", readyDate: "2027-01-02" });
    expect(await loadRetention("NONE")).toBeNull();
  });
});
