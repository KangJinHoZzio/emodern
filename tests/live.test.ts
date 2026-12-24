import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KOBIS_DAILY_CALL_LIMIT } from "@/config/api";
import { findManualLink } from "@/matching/links";
import { countKobisCall } from "@/server/kobis/call-limit";
import { KobisLimitError } from "@/server/kobis/limit-error";
import { getDailyBoxOffice, getKobisMovie } from "@/server/kobis/client";
import {
  loadBoxOfficePosters,
  loadRetention,
  loadSearch,
  loadSearchPosters,
  loadTmdbLink,
} from "@/server/movies";
import type { KobisMovie } from "@/types/movie";

vi.mock("@/matching/links", () => ({ findManualLink: vi.fn() }));

const SECRET = "test-secret-key";
const fetchMock = vi.fn<typeof fetch>();
const store = globalThis as { kobisCalls?: unknown };
const calls = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T03:00:00Z") });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("DATA_MODE", "live");
  vi.stubEnv("KOBIS_API_KEY", SECRET);
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset();
  vi.mocked(findManualLink).mockReset();
  delete store.kobisCalls;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const boxOffice = (movies: [code: string, audience: number][]) =>
  Response.json({
    boxOfficeResult: {
      dailyBoxOfficeList: movies.map(([movieCd, audience], index) => ({
        rank: String(index + 1),
        movieCd,
        movieNm: "가상 영화",
        openDt: "2026-12-01",
        audiCnt: String(audience),
        scrnCnt: "10",
        showCnt: "20",
      })),
    },
  });
const movieInfo = (openDt: string, movieCd = "20260001") =>
  Response.json({
    movieInfoResult: {
      movieInfo: {
        movieCd,
        movieNm: "가상 영화",
        movieNmEn: "Imaginary Film",
        movieNmOg: "",
        prdtYear: "2026",
        showTm: "120",
        openDt,
        nations: [{ nationNm: "한국" }],
        directors: [{ peopleNm: "가온별", peopleNmEn: "GA On-byeol" }],
        audits: [{ watchGradeNm: "전체관람가" }],
      },
    },
  });

describe("KOBIS 조회", () => {
  it("날짜 형식과 숫자를 변환하고 저장 금지로 요청한다", async () => {
    fetchMock.mockResolvedValueOnce(boxOffice([["20260001", 1234]]));
    const { data, baseDate } = await getDailyBoxOffice("2026-12-23");
    expect(data[0]).toMatchObject({ rank: 1, audience: 1234, openDate: "2026-12-01" });
    expect(baseDate).toBe("2026-12-23");
    expect(calls()[0]?.searchParams.get("targetDt")).toBe("20261223");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ cache: "no-store" });
  });
  it("형식이 틀린 영화코드는 요청하지 않고, 없는 영화는 null로 처리한다", async () => {
    expect(await getKobisMovie("../x")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(Response.json({ movieInfoResult: { movieInfo: {} } }));
    expect(await getKobisMovie("99999999")).toBeNull();
  });
  const movieList = (movies: object[], totCnt = movies.length) =>
    Response.json({ movieListResult: { totCnt, movieList: movies } });

  it("감독 검색에서도 전체 장르나 대표 장르가 성인물인 영화를 뺀다", async () => {
    fetchMock.mockResolvedValueOnce(
      movieList([
        { movieCd: "1", movieNm: "가", openDt: "", nationAlt: "한국,미국", genreAlt: "코미디" },
        { movieCd: "2", movieNm: "나", openDt: "20200101", genreAlt: "드라마,성인물(에로)" },
        { movieCd: "3", movieNm: "다", openDt: "20200101", repGenreNm: "성인물(에로)" },
      ]),
    );
    const { data } = await loadSearch({
      by: "director",
      text: "가온",
      years: "recent",
      starts: [],
    });
    const params = calls()[0]?.searchParams;
    expect(params?.get("directorNm")).toBe("가온");
    expect(params?.has("openStartDt")).toBe(false);
    expect(params?.has("openEndDt")).toBe(false);
    expect(params?.get("curPage")).toBe("1");
    expect(data).toMatchObject({ total: 1, isTotalWithAdult: false });
    expect(data.movies).toEqual([
      {
        kobisMovieCd: "1",
        title: "가",
        titleEn: null,
        openDate: null,
        productionYear: null,
        countries: ["한국", "미국"],
        directors: [],
      },
    ]);
  });
  type Kind = "adult" | "clear" | "hidden" | "kept";
  /** 위치마다 정한 종류의 가상 목록. hidden은 상세를 봐야 성인물인 줄 아는 영화, kept는 일반 멜로 */
  const respondWithList = (totCnt: number, kindOf: (index: number) => Kind) =>
    fetchMock.mockImplementation(async (input) => {
      const { pathname, searchParams } = new URL(String(input));
      if (pathname.includes("searchMovieInfo")) {
        const movieCd = searchParams.get("movieCd") ?? "";
        const actors = kindOf(Number(movieCd)) === "kept" ? [{ peopleNm: "가", cast: "나" }] : [];
        const audits = [{ watchGradeNm: "청소년관람불가" }];
        return Response.json({ movieInfoResult: { movieInfo: { movieCd, audits, actors } } });
      }
      if (!pathname.includes("searchMovieList")) return Response.json({ results: [] });
      const size = Number(searchParams.get("itemPerPage"));
      const start = (Number(searchParams.get("curPage")) - 1) * size;
      const genres = { adult: "성인물(에로)", clear: "코미디", hidden: "멜로/로맨스", kept: "멜로/로맨스" };
      const movies = Array.from({ length: Math.max(0, Math.min(size, totCnt - start)) }, (_, i) => ({
        movieCd: String(start + i).padStart(8, "0"),
        movieNm: "가상 영화",
        genreAlt: genres[kindOf(start + i)],
      }));
      return movieList(movies, totCnt);
    });
  /** 끝까지 "다음"을 눌러 가며 쪽마다 영화 위치와 KOBIS 호출 수를 모읍니다. */
  const readAllPages = async () => {
    const pages: { codes: number[]; lists: number; audits: number; starts: number[] }[] = [];
    for (let starts: number[] = []; ; ) {
      fetchMock.mockClear();
      const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts });
      const count = (name: string) => calls().filter((url) => url.pathname.includes(name)).length;
      pages.push({
        codes: data.movies.map((movie) => Number(movie.kobisMovieCd)),
        lists: count("searchMovieList"),
        audits: count("searchMovieInfo"),
        starts,
      });
      if (data.nextStart === null) return pages;
      expect(data.nextStart).toBeGreaterThan(starts.at(-1) ?? 0);
      starts = [...starts, data.nextStart];
    }
  };
  const visibleOf = (totCnt: number, kindOf: (index: number) => Kind) =>
    Array.from({ length: totCnt }, (_, index) => index).filter((index) =>
      ["clear", "kept"].includes(kindOf(index)),
    );

  it("성인물을 빼고도 한 쪽을 20편으로 채우며, 쪽 사이에 겹치거나 빠지는 영화가 없다", async () => {
    const kinds: Kind[] = ["adult", "hidden", "clear", "adult", "kept", "adult", "clear"];
    const kindOf = (index: number) => kinds[index % kinds.length] ?? "clear";
    // 개봉일이 없는 목록이라 영화코드가 큰 것부터 나옵니다.
    respondWithList(650, kindOf);
    const pages = await readAllPages();
    expect(pages.flatMap(({ codes }) => codes)).toEqual(visibleOf(650, kindOf).reverse());
    expect(pages.slice(0, -1).every(({ codes }) => codes.length === 20)).toBe(true);
    const third = pages[2];
    const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts: third?.starts ?? [] });
    expect(data.movies.map((movie) => Number(movie.kobisMovieCd))).toEqual(third?.codes);
    expect(data).toMatchObject({ total: 650, isTotalWithAdult: true });
  });
  it("조회 한도에 걸리면 찾은 만큼 보여주고 다음 쪽에서 이어 간다", async () => {
    const mostlyAdult = (index: number): Kind => (index % 50 === 49 ? "clear" : "adult");
    respondWithList(3_100, mostlyAdult);
    const byList = await readAllPages();
    expect(byList.map(({ codes }) => codes.length)).toEqual([...Array(10).fill(6), 2]);
    // 편수를 알아보는 첫 조회 한 번과 목록 세 번
    expect(Math.max(...byList.map(({ lists }) => lists))).toBe(4);
    expect(byList.flatMap(({ codes }) => codes)).toEqual(visibleOf(3_100, mostlyAdult));

    const mostlyHidden = (index: number): Kind => (index % 10 === 9 ? "clear" : "hidden");
    respondWithList(600, mostlyHidden);
    const byAudit = await readAllPages();
    expect(Math.max(...byAudit.map(({ audits }) => audits))).toBe(40);
    expect(byAudit.flatMap(({ codes }) => codes)).toEqual(visibleOf(600, mostlyHidden).reverse());
  });
  it("목록 끝을 넘은 위치는 빈 쪽이다", async () => {
    respondWithList(30, () => "clear");
    const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts: [500] });
    expect(data).toMatchObject({ total: 30, movies: [], nextStart: null });
  });
  const adultsOnly = { audits: [{ watchGradeNm: "청소년관람불가" }], actors: [] as object[] };
  /** 목록에는 두 편이 있고, 첫 편의 상세와 TMDB 응답을 바꿔 가며 남는 영화코드를 봅니다. */
  const codesLeft = async (listed: object, detail: object | null, tmdbStatus = 200) => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("searchMovieList")) {
        return movieList([
          { movieCd: "20260001", movieNm: "가상 영화", genreAlt: "멜로/로맨스", ...listed },
          { movieCd: "20260002", movieNm: "나", genreAlt: "코미디" },
        ]);
      }
      if (url.includes("searchMovieInfo")) {
        const movieInfo = { movieCd: "20260001", ...detail };
        return detail ? Response.json({ movieInfoResult: { movieInfo } }) : new Response(null, { status: 400 });
      }
      return Response.json({ results: [] }, { status: tmdbStatus });
    });
    const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts: [] });
    return data.movies.map((movie) => movie.kobisMovieCd).sort();
  };
  const BOTH = ["20260001", "20260002"];
  const REST = ["20260002"];

  it("장르가 성인물이 아니어도 청소년관람불가이고 배역 이름이 없으면 뺀다", async () => {
    expect(await codesLeft({}, adultsOnly)).toEqual(REST);
    expect(await codesLeft({ genreAlt: "드라마" }, adultsOnly)).toEqual(REST);
    expect(await codesLeft({ directors: [{ peopleNm: "나" }] }, adultsOnly)).toEqual(REST);
    expect(await codesLeft({ genreAlt: "" }, adultsOnly)).toEqual(REST);
    const nameOnly = { ...adultsOnly, actors: [{ peopleNm: "나", cast: "" }] };
    expect(await codesLeft({}, nameOnly)).toEqual(REST);
    const withRole = { ...adultsOnly, actors: [{ peopleNm: "나", cast: "다" }] };
    expect(await codesLeft({}, withRole)).toEqual(BOTH);
    expect(await codesLeft({}, { ...adultsOnly, audits: [{ watchGradeNm: "전체관람가" }] })).toEqual(BOTH);
    expect(await codesLeft({}, { actors: [] })).toEqual(BOTH);
  });
  it("의심 장르가 아니면 상세를 조회하지 않고 남긴다", async () => {
    expect(await codesLeft({ genreAlt: "공포(호러)" }, adultsOnly)).toEqual(BOTH);
    expect(calls().every((url) => url.pathname.includes("searchMovieList"))).toBe(true);
  });
  it("제목에 무삭제가 있으면 감독이 있거나 등급을 조회하지 못해도 뺀다", async () => {
    const uncut = { movieNm: "가상 영화 무삭제판", directors: [{ peopleNm: "나" }] };
    expect(await codesLeft(uncut, adultsOnly)).toEqual(REST);
    expect(await codesLeft(uncut, null)).toEqual(REST);
    expect(await codesLeft({}, null)).toEqual(BOTH);
  });
  it("TMDB 조회에 실패하면 빼지 않는다", async () => {
    expect(await codesLeft({}, adultsOnly, 401)).toEqual(BOTH);
  });
  it("한 쪽뿐인 결과는 확인한 뒤의 정확한 편수를 보여준다", async () => {
    await codesLeft({}, adultsOnly);
    const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts: [] });
    expect(data).toMatchObject({ total: 1, isTotalWithAdult: false, nextStart: null });
  });
  it("모두 성인물이면 0편이다", async () => {
    fetchMock.mockResolvedValueOnce(movieList([{ movieCd: "1", movieNm: "가", genreAlt: "성인물(에로)" }]));
    const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts: [] });
    expect(data).toMatchObject({ total: 0, movies: [], nextStart: null });
  });
  it("검색어 없이 한 해만 고르거나 연도 조건을 뺄 수 있다", async () => {
    fetchMock.mockImplementation(async () => movieList([]));
    await loadSearch({ by: "title", text: "", years: 2019, starts: [] });
    await loadSearch({ by: "title", text: "가", years: "recent", starts: [] });
    const requests = calls().map((url) => url.searchParams);
    const [year, all] = [requests[0], requests.at(-1)];
    expect([year?.get("openStartDt"), year?.get("openEndDt")]).toEqual(["2019", "2019"]);
    expect(year?.has("movieNm")).toBe(false);
    expect(all?.has("openStartDt")).toBe(false);
  });
});

describe("장애 대응", () => {
  it("일시적인 오류는 1초 뒤 한 번만 재시도한다", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    fetchMock.mockResolvedValueOnce(boxOffice([]));
    const result = getDailyBoxOffice("2026-12-23");
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await result).data).toEqual([]);
  });
  it("오류 메시지에 키나 주소를 남기지 않는다", async () => {
    fetchMock.mockImplementation(async (url) => {
      throw new Error(`connect failed ${String(url)}`);
    });
    const failure = getDailyBoxOffice("2026-12-23").catch((error: unknown) => error as Error);
    await vi.runAllTimersAsync();
    const error = await failure;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(error).toHaveProperty("message", "KOBIS 요청 실패: 연결 오류");
    expect(inspect(error)).not.toContain(SECRET);
  });
  it("HTTP 200으로 온 KOBIS 오류는 재시도하지 않는다", async () => {
    fetchMock.mockResolvedValue(Response.json({ faultInfo: { errorCode: "320010" } }));
    await expect(getDailyBoxOffice("2026-12-23")).rejects.toThrow("오류 코드 320010");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("하루 한도를 넘으면 요청을 막고 다음 날 다시 센다", () => {
    const today = new Date();
    for (let i = 0; i < KOBIS_DAILY_CALL_LIMIT; i += 1) countKobisCall(today);
    expect(() => countKobisCall(today)).toThrow(KobisLimitError);
    expect(() => countKobisCall(new Date("2026-12-24T15:00:00Z"))).not.toThrow();
  });
});

describe("실제 유지율", () => {
  const respond = (openDt: string, audienceOn: (date: string) => number | null) =>
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("searchMovieInfo")) return movieInfo(openDt);
      const audience = audienceOn(url.searchParams.get("targetDt") ?? "");
      return boxOffice(audience === null ? [] : [["20260001", audience]]);
    });

  it("개봉일부터 14일을 조회해 계산한다", async () => {
    respond("20261201", (date) => (date <= "20261207" ? 100 : 60));
    expect(await loadRetention("20260001")).toMatchObject({ status: "done", percent: 60 });
    const dates = calls().flatMap((url) => url.searchParams.get("targetDt") ?? []);
    expect(dates.sort()).toEqual(
      Array.from({ length: 14 }, (_, index) => String(20261201 + index)),
    );
  });
  it("1주차에 순위 밖인 날이 있으면 2주차를 조회하지 않는다", async () => {
    respond("20261201", (date) => (date === "20261203" ? null : 100));
    expect(await loadRetention("20260001")).toMatchObject({ status: "done", percent: null });
    expect(fetchMock).toHaveBeenCalledTimes(8);
  });
  it("공개 시점 전이면 박스오피스를 조회하지 않는다", async () => {
    respond("20261220", () => 100);
    expect(await loadRetention("20260001")).toMatchObject({ status: "notReady" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("TMDB 연결", () => {
  const movie: KobisMovie = {
    kobisMovieCd: "20260001",
    title: "가상 영화",
    titleEn: "Imaginary Film",
    titleOriginal: null,
    openDate: "2026-12-01",
    productionYear: 2026,
    runtimeMinutes: 120,
    countries: ["한국"],
    directors: [{ name: "가온별", nameEn: "GA On-byeol" }],
    rating: null,
  };
  const details = (id: number, director: string) =>
    Response.json({
      id,
      title: "가상 영화",
      original_title: "가상 영화",
      original_language: "ko",
      poster_path: "/a.jpg",
      release_date: "2026-12-01",
      runtime: 120,
      production_countries: [{ iso_3166_1: "KR" }],
      credits: {
        crew: [
          { id: 1, job: "Director", name: director, original_name: director, profile_path: "/d.jpg" },
          { id: 2, job: "Writer", name: "작가", original_name: "작가", profile_path: null },
        ],
        cast: [5, 3, 1, 4, 2].map((order) => ({
          id: 10 + order,
          order,
          name: `배우${order}`,
          original_name: `배우${order}`,
          profile_path: null,
        })),
      },
      release_dates: {
        results: [
          {
            iso_3166_1: "KR",
            release_dates: [
              { release_date: "2026-11-01T00:00:00.000Z", type: 1 },
              { release_date: "2026-12-01T00:00:00.000Z", type: 3 },
            ],
          },
        ],
      },
      translations: {
        translations: [{ iso_639_1: "en", iso_3166_1: "US", data: { title: "Imaginary Film" } }],
      },
      videos: { results: [] },
    });
  const respond = (ids: number[], director = "On-byeol Ga") =>
    fetchMock.mockImplementation(async (input) => {
      const { pathname } = new URL(String(input));
      return pathname.endsWith("/search/movie")
        ? Response.json({ results: ids.map((id) => ({ id })) })
        : details(Number(pathname.split("/").at(-1)), director);
    });

  it("TMDB와 연결된 영화는 배역이 없는 청소년관람불가 멜로여도 검색에 남긴다", async () => {
    vi.mocked(findManualLink).mockReturnValue({ decision: "confirmed", tmdbId: 7 } as never);
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      const listed = { movieCd: "20260001", movieNm: "가상 영화", genreAlt: "멜로/로맨스" };
      if (url.includes("searchMovieList")) {
        return Response.json({ movieListResult: { totCnt: 1, movieList: [listed] } });
      }
      if (url.includes("searchMovieInfo")) {
        const audits = [{ watchGradeNm: "청소년관람불가" }];
        return Response.json({ movieInfoResult: { movieInfo: { ...listed, audits, actors: [] } } });
      }
      return details(7, "On-byeol Ga");
    });
    const { data } = await loadSearch({ by: "title", text: "가", years: "recent", starts: [] });
    expect(data.movies).toHaveLength(1);
    expect(calls().some((url) => url.pathname.endsWith("/movie/7"))).toBe(true);
  });
  it("확실하면 연결하고, 상세만 24시간 캐시한다", async () => {
    respond([7]);
    expect(await loadTmdbLink(movie)).toMatchObject({
      status: "linked",
      movie: { data: { tmdbId: 7, titleEn: "Imaginary Film", koreaReleaseDates: ["2026-12-01"] } },
    });
    for (const [url, init] of fetchMock.mock.calls) {
      expect(init).toMatchObject(
        String(url).includes("/search/")
          ? { cache: "no-store" }
          : { next: { revalidate: 86_400 } },
      );
    }
  });
  it("감독과 출연 순서가 앞선 배우 네 명을 사진 주소와 함께 준다", async () => {
    respond([7]);
    const link = await loadTmdbLink(movie);
    const data = link.status === "linked" ? link.movie.data : null;
    expect(data?.directorPeople).toEqual([{ id: 1, name: "On-byeol Ga", photoPath: "/d.jpg" }]);
    expect(data?.leadActors.map(({ name }) => name)).toEqual(["배우1", "배우2", "배우3", "배우4"]);
  });
  it("동점 후보가 있거나 감독이 다르면 숨긴다", async () => {
    respond([7, 8]);
    expect(await loadTmdbLink(movie)).toEqual({ status: "hidden" });
    respond([7], "Someone Else");
    expect(await loadTmdbLink(movie)).toEqual({ status: "hidden" });
    respond([]);
    expect(await loadTmdbLink(movie)).toEqual({ status: "hidden" });
  });
  it("직접 확인한 연결이 자동 판정보다 우선한다", async () => {
    const link = { kobisMovieCd: "20260001", reason: "", checkedAt: "2026-12-24" };
    respond([7], "Someone Else");
    vi.mocked(findManualLink).mockReturnValue({ ...link, tmdbId: 9, decision: "confirmed" });
    expect(await loadTmdbLink(movie)).toMatchObject({ movie: { data: { tmdbId: 9 } } });
    respond([7]);
    vi.mocked(findManualLink).mockReturnValue({ ...link, tmdbId: 7, decision: "rejected" });
    expect(await loadTmdbLink(movie)).toEqual({ status: "hidden" });
  });
  it("포스터 줄은 연결된 영화를 다시 매칭하지 않고, 일부가 실패해도 나머지를 돌려준다", async () => {
    const entry = { rank: 1, title: "", openDate: null, audience: 0, totalAudience: null, screens: 0, showings: 0 };
    const entries = ["30000001", "30000002"].map((kobisMovieCd) => ({ ...entry, kobisMovieCd }));
    fetchMock.mockImplementation(async (input) => {
      const { pathname, searchParams } = new URL(String(input));
      const code = searchParams.get("movieCd");
      if (code === "30000002") return new Response(null, { status: 401 });
      if (code) return movieInfo("20261201", code);
      return pathname.endsWith("/search/movie")
        ? Response.json({ results: [{ id: 7 }] })
        : details(7, "On-byeol Ga");
    });
    for (const expectedKobisCalls of [["30000001", "30000002"], ["30000002"]]) {
      fetchMock.mockClear();
      expect(await loadBoxOfficePosters(entries)).toMatchObject({
        posters: [{ kobisMovieCd: "30000001", movie: { data: { tmdbId: 7 } } }],
        hasFailure: true,
      });
      expect(calls().flatMap((url) => url.searchParams.get("movieCd") ?? [])).toEqual(
        expectedKobisCalls,
      );
    }
  });
  it("감독 표기만 달라 떨어진 검색 결과는 KOBIS 상세로 한 번만 확인한다", async () => {
    const result = {
      title: "가상 영화",
      titleEn: null,
      openDate: "2026-12-01",
      productionYear: 2026,
      countries: ["한국"],
      directors: ["다른 표기"],
    };
    const linked = { ...result, kobisMovieCd: "50000001" };
    const unlinked = { ...result, kobisMovieCd: "50000002" };
    const search = async (director: string, movie: typeof linked) => {
      fetchMock.mockReset();
      fetchMock.mockImplementation(async (input) => {
        const { pathname, searchParams } = new URL(String(input));
        const code = searchParams.get("movieCd");
        if (code) return movieInfo("20261201", code);
        return pathname.endsWith("/search/movie")
          ? Response.json({ results: [{ id: 7 }] })
          : details(7, director);
      });
      const { posters } = await loadSearchPosters([movie]);
      return [posters.length, calls().filter((url) => url.searchParams.has("movieCd")).length];
    };
    expect(await search("On-byeol Ga", linked)).toEqual([1, 1]);
    expect(await search("On-byeol Ga", linked)).toEqual([1, 0]);
    expect(await search("Someone Else", unlinked)).toEqual([0, 1]);
    expect(await search("Someone Else", unlinked)).toEqual([0, 0]);
  });
  it("검색 결과의 포스터는 KOBIS를 더 부르지 않고 찾는다", async () => {
    respond([7], "가온별");
    const result = {
      kobisMovieCd: "40000001",
      title: "가상 영화",
      titleEn: null,
      openDate: "2026-12-01",
      productionYear: 2026,
      countries: ["한국"],
      directors: ["가온별"],
    };
    expect(await loadSearchPosters([result])).toMatchObject({
      posters: [{ kobisMovieCd: "40000001", movie: { data: { tmdbId: 7 } } }],
      hasFailure: false,
    });
    expect(calls().every((url) => url.hostname === "api.themoviedb.org")).toBe(true);
    const other = { ...result, kobisMovieCd: "40000002", directors: ["나래별"] };
    expect((await loadSearchPosters([other])).posters).toEqual([]);
  });
  it("TMDB 장애는 상태로 알린다", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 401 }));
    expect(await loadTmdbLink(movie)).toEqual({ status: "failed" });
  });
});
