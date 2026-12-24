import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEWS_LANES } from "@/config/api";
import { loadNewsByMovie } from "@/server/movies";
import type { KobisSearchResult } from "@/types/movie";

const movies = Array.from(
  { length: 12 },
  (_, index) => ({ kobisMovieCd: `M${index}`, title: `가상${index}` }) as KobisSearchResult,
);

beforeEach(() => {
  vi.stubEnv("DATA_MODE", "live");
  vi.stubEnv("NAVER_CLIENT_ID", "test-id");
  vi.stubEnv("NAVER_CLIENT_SECRET", "test-secret");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("검색 목록의 영화별 기사", () => {
  it("동시 요청 수를 지키고, 한 편이 실패해도 나머지를 영화에 맞게 돌려준다", async () => {
    let active = 0;
    let most = 0;
    vi.stubGlobal("fetch", async (input: URL | string) => {
      active += 1;
      most = Math.max(most, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
      const query = new URL(String(input)).searchParams.get("query") ?? "";
      if (query === "가상3 영화") return new Response(null, { status: 401 });
      return Response.json({
        items: [
          { title: query, originallink: "", link: "", description: "", pubDate: "2026-12-23" },
        ],
      });
    });
    const news = loadNewsByMovie(movies, 2);
    const results = await Promise.all(movies.map(({ kobisMovieCd }) => news.get(kobisMovieCd)));
    expect(most).toBe(NEWS_LANES);
    results.forEach((result, index) =>
      expect(result).toMatchObject(
        index === 3
          ? { status: "failed" }
          : { status: "loaded", items: [{ titleHtml: `가상${index} 영화` }] },
      ),
    );
  });
});
