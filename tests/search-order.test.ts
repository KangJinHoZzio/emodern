import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays } from "@/lib/dates";
import { loadSearch } from "@/server/movies";
import type { SearchQuery } from "@/types/movie";

vi.mock("@/config/search", async (original) => ({
  ...(await original<typeof import("@/config/search")>()),
  IS_POSTER_ONLY_LIST: true,
}));
vi.mock("@/server/link-movie", () => ({
  findLinkedTmdbMovieFromSearch: vi.fn(async ({ kobisMovieCd }: { kobisMovieCd: string }) => {
    if (tmdb.isDown(kobisMovieCd)) throw new Error("TMDB 오류");
    return tmdb.posterOf(kobisMovieCd);
  }),
}));

const linked = (posterPath: string | null) => ({ data: { posterPath } });
const tmdb = {
  isDown: (_code: string): boolean => false,
  posterOf: (_code: string): ReturnType<typeof linked> | null => linked("/p.jpg"),
};
const TODAY = "2026-12-24";
interface Film {
  movieCd: string;
  openDt: string;
  genreAlt: string;
}
const film = (index: number, openDate: string, genreAlt = "코미디"): Film => ({
  movieCd: String(index).padStart(8, "0"),
  openDt: openDate.replaceAll("-", ""),
  genreAlt,
});
let films: Film[] = [];
let listCalls = 0;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T03:00:00Z"), toFake: ["Date"] });
  vi.stubEnv("DATA_MODE", "live");
  vi.stubEnv("KOBIS_API_KEY", "test-key");
  delete (globalThis as { kobisCalls?: unknown }).kobisCalls;
  listCalls = 0;
  tmdb.isDown = () => false;
  tmdb.posterOf = () => linked("/p.jpg");
  vi.stubGlobal("fetch", async (input: URL | string) => {
    listCalls += 1;
    // 하루 한도는 이 테스트의 대상이 아닙니다.
    delete (globalThis as { kobisCalls?: unknown }).kobisCalls;
    const { searchParams } = new URL(String(input));
    const from = searchParams.get("openStartDt");
    const to = searchParams.get("openEndDt");
    const matches = films.filter(
      ({ openDt }) => (!from || openDt.slice(0, 4) >= from) && (!to || openDt.slice(0, 4) <= to),
    );
    const start = (Number(searchParams.get("curPage")) - 1) * 100;
    const movieList = matches
      .slice(start, start + 100)
      .map((entry) => ({ ...entry, movieNm: "가상 영화" }));
    return Response.json({ movieListResult: { totCnt: matches.length, movieList } });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** 최근 개봉순이지만 며칠씩 어긋나고, 재개봉작처럼 오래된 영화가 앞에 섞인 가상 KOBIS 목록 */
function makeFilms(count: number): Film[] {
  return Array.from({ length: count }, (_, index) => {
    if (index % 40 === 3) return film(index, "2003-12-05");
    const jitter = (index * 7) % 5;
    const openDate = addDays("2027-01-20", -Math.floor(index / 6) + jitter);
    return film(index, openDate, index % 3 === 0 ? "성인물(에로)" : "코미디");
  });
}
const search = (query: Partial<SearchQuery>) =>
  loadSearch({ by: "title", text: "", years: "recent", starts: [], ...query });
async function readAll(query: Partial<SearchQuery>) {
  const pages = [];
  for (let starts: number[] = []; ; ) {
    const before = listCalls;
    const { data } = await search({ ...query, starts });
    pages.push({ ...data, calls: listCalls - before });
    if (data.nextStart === null) return pages;
    starts = [...starts, data.nextStart];
  }
}
const toDate = (openDt: string) => openDt.replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3");
const newest = (a: Film, b: Film) =>
  b.openDt.localeCompare(a.openDt) || b.movieCd.localeCompare(a.movieCd);
const codes = (list: Film[]) => list.map(({ movieCd }) => movieCd);
const isClean = ({ genreAlt }: Film) => genreAlt === "코미디";

describe("검색 목록의 순서", () => {
  it("오늘까지 개봉한 최근 3,000편을 해가 바뀌어도 겹치거나 빠짐없이 최근 개봉순으로 준다", async () => {
    films = makeFilms(4_000);
    const pages = await readAll({});
    const expected = films
      .filter(({ openDt }) => toDate(openDt) <= TODAY)
      .sort(newest)
      .slice(0, 3_000)
      .filter(isClean);
    expect(new Set(expected.map(({ openDt }) => openDt.slice(0, 4))).size).toBeGreaterThan(1);
    expect(pages.flatMap(({ movies }) => movies.map((movie) => movie.kobisMovieCd))).toEqual(
      codes(expected),
    );
    expect(pages.slice(0, -1).every(({ movies }) => movies.length === 20)).toBe(true);
    expect(pages[0]).toMatchObject({ total: 3_000, order: "newest", isCapped: true });
    expect(pages[0]?.calls).toBeLessThanOrEqual(5);
    expect((await search({ starts: [3_000] })).data).toMatchObject({ movies: [], nextStart: null });
  });
  it("개봉 예정작만 가까운 개봉일부터 준다", async () => {
    films = makeFilms(1_000);
    const pages = await readAll({ years: "upcoming" });
    const expected = films.filter(({ openDt }) => toDate(openDt) > TODAY).sort(newest).reverse();
    expect(expected.length).toBeGreaterThan(20);
    expect(pages.flatMap(({ movies }) => movies.map((movie) => movie.kobisMovieCd))).toEqual(
      codes(expected.filter(isClean)),
    );
    expect(pages[0]).toMatchObject({ order: "soonest", isCapped: false });
  });
  it("한 해를 고르면 그 해만 최근 개봉순으로 준다", async () => {
    films = makeFilms(1_500);
    const pages = await readAll({ years: 2026 });
    const expected = films.filter(({ openDt }) => openDt.startsWith("2026")).sort(newest);
    expect(pages.flatMap(({ movies }) => movies.map((movie) => movie.kobisMovieCd))).toEqual(
      codes(expected.filter(isClean)),
    );
  });
  it("연도 없는 검색은 2000년 이전, 개봉 예정, 개봉일이 없는 영화까지 최신순으로 찾는다", async () => {
    films = makeFilms(1_000).flatMap((entry, index) =>
      index % 3 === 1 ? [entry, film(5_000 + index, "")] : [entry],
    );
    films.push(film(9_001, "1999-05-01"), film(9_002, "1961-01-01"));
    const pages = await readAll({ text: "가" });
    const expected = films.filter(isClean).sort(newest);
    expect(pages.flatMap(({ movies }) => movies.map((movie) => movie.kobisMovieCd))).toEqual(
      codes(expected),
    );
    expect(expected[0]?.openDt.slice(0, 4)).toBe("2027");
    expect(pages[0]).toMatchObject({ total: films.length, order: "newest", isCapped: false });
    const inYear = await readAll({ text: "가", years: 2026 });
    expect(inYear.flatMap(({ movies }) => movies.map((movie) => movie.kobisMovieCd))).toEqual(
      codes(expected.filter(({ openDt }) => openDt.startsWith("2026"))),
    );
  });
  it("연도 없는 검색 결과가 3,000편을 넘으면 KOBIS 순서로 둔다", async () => {
    films = Array.from({ length: 3_000 }, (_, index) => film(index, addDays("2026-01-01", -index)));
    films.unshift(...films.splice(5, 1));
    const limit = (await search({ text: "가" })).data;
    expect([limit.order, limit.movies[0]?.kobisMovieCd]).toEqual(["newest", "00000000"]);
    films.push(film(3_000, "1990-01-01"));
    const over = (await search({ text: "가" })).data;
    expect([over.order, over.movies[0]?.kobisMovieCd]).toEqual(["kobis", "00000005"]);
    expect((await search({ text: "가", starts: [3_000] })).data.movies).toHaveLength(1);
  });
  const shown = (pages: { movies: { kobisMovieCd: string }[] }[]) =>
    pages.flatMap(({ movies }) => movies.map((movie) => movie.kobisMovieCd));
  it("둘러보는 목록에서는 포스터가 없는 영화를 빼고, 검색과 개봉 예정에서는 남긴다", async () => {
    films = makeFilms(1_000);
    // 3편에 1편은 연결되지 않고, 5편에 1편은 연결됐지만 포스터가 없습니다.
    const hasPoster = (code: string) => Number(code) % 3 !== 1 && Number(code) % 5 !== 0;
    tmdb.posterOf = (code) => (Number(code) % 3 === 1 ? null : linked(hasPoster(code) ? "/p.jpg" : null));
    const inYear = films.filter(({ openDt }) => openDt.startsWith("2026")).sort(newest).filter(isClean);
    const withPoster = codes(inYear).filter(hasPoster);
    expect(withPoster.length).toBeLessThan(inYear.length);
    const pages = await readAll({ years: 2026 });
    expect(shown(pages)).toEqual(withPoster);
    expect(pages.slice(0, -1).every(({ movies }) => movies.length === 20)).toBe(true);
    expect(pages[0]?.posterFilter).toBe("on");
    const recent = films.filter(({ openDt }) => toDate(openDt) <= TODAY).sort(newest).filter(isClean);
    expect(shown(await readAll({}))).toEqual(codes(recent).filter(hasPoster));

    const searched = await readAll({ text: "가", years: 2026 });
    expect(shown(searched)).toEqual(codes(inYear));
    expect(searched[0]?.posterFilter).toBe("off");
    const upcoming = await readAll({ years: "upcoming" });
    expect(shown(upcoming).some((code) => !hasPoster(code))).toBe(true);
  });
  it("샘플 목록에서도 포스터가 없는 영화를 빼고, 검색에서는 남긴다", async () => {
    vi.stubEnv("DATA_MODE", "sample");
    expect(shown([(await search({})).data])).not.toContain("SAMPLE05");
    expect(shown([(await search({ text: "0시의 세탁소" })).data])).toEqual(["SAMPLE05"]);
  });
  it("포스터를 확인하지 못한 영화는 남기고, 모두 실패하면 거르지 못했다고 알린다", async () => {
    films = makeFilms(60);
    const all = codes([...films].sort(newest).filter(isClean));
    tmdb.posterOf = () => null;
    tmdb.isDown = (code) => Number(code) % 2 === 0;
    const partly = await readAll({ years: 2027 });
    const in2027 = all.filter((code) => films[Number(code)]?.openDt.startsWith("2027"));
    expect(shown(partly)).toEqual(in2027.filter((code) => Number(code) % 2 === 0));
    expect(partly[0]?.posterFilter).toBe("on");
    tmdb.isDown = () => true;
    const down = await readAll({ years: 2027 });
    expect(shown(down)).toEqual(in2027);
    expect(down[0]?.posterFilter).toBe("failed");
  });
  it("포스터가 거의 없으면 정한 편수까지만 확인하고 다음 쪽에서 이어 간다", async () => {
    films = Array.from({ length: 250 }, (_, index) => film(index, addDays("2026-12-01", -index)));
    tmdb.posterOf = (code) => (Number(code) % 50 === 0 ? linked("/p.jpg") : null);
    const pages = await readAll({ years: 2026 });
    expect(pages.map(({ movies }) => movies.length)).toEqual([2, 2, 1]);
    expect(shown(pages).map(Number)).toEqual([0, 50, 100, 150, 200]);
  });
});
