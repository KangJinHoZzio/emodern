import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import korea from "@data/map/korea.json";
import { REGIONS } from "@/config/regions";
import { buildTrend, isWeekend, missingLabel, niceStep, regionColor, toSegments, trendDates } from "@/lib/trend";
import { streamLines } from "@/server/http/stream-lines";
import { streamRegions, streamTrend } from "@/server/movies";
import type { BoxOfficeEntry } from "@/types/movie";

const entry = (kobisMovieCd: string, rank: number, audience: number): BoxOfficeEntry => ({
  kobisMovieCd,
  title: `영화 ${kobisMovieCd}`,
  rank,
  audience,
  totalAudience: audience * 2,
  openDate: null,
  screens: 1,
  showings: 1,
});

describe("흥행 흐름 계산", () => {
  it("그달 1일부터 기준일까지, 월초에는 최근 14일을 고른다", () => {
    const month = trendDates("2026-12-23");
    expect([month[0], month.at(-1), month.length]).toEqual(["2026-12-01", "2026-12-23", 23]);
    const early = trendDates("2027-01-03");
    expect([early[0], early.at(-1), early.length]).toEqual(["2026-12-21", "2027-01-03", 14]);
  });
  it("10위 밖인 날을 0이 아니라 null로 둔다", () => {
    const trend = buildTrend("A", ["d1", "d2", "d3"], [
      [entry("A", 1, 100), entry("B", 2, 50)],
      [entry("B", 1, 70)],
      [entry("B", 1, 60), entry("A", 2, 40)],
    ]);
    expect(trend.audience).toEqual([100, null, 40]);
    expect(trend.totalAudience).toEqual([200, null, 80]);
    expect(trend.movies.map(({ ranks }) => ranks)).toEqual([
      [1, null, 2],
      [2, 1, 1],
    ]);
  });
  it("null에서 선을 끊는다", () => {
    expect(toSegments([1, 2, null, 3]).map((points) => points.map(({ index }) => index))).toEqual([
      [0, 1],
      [3],
    ]);
  });
  it("주말, 눈금, 색 단계를 고른다", () => {
    expect(["2026-12-18", "2026-12-19", "2026-12-20"].map(isWeekend)).toEqual([false, true, true]);
    for (const max of [1, 7, 99, 1_234, 145_000, 987_654]) {
      expect(Math.ceil(max / niceStep(max))).toBeLessThanOrEqual(4);
    }
    expect(regionColor(25)).not.toBe(regionColor(10));
    expect(regionColor(0)).toBe(regionColor(1.9));
    expect(regionColor(4.9999)).toBe(regionColor(5));
    expect(missingLabel("2026-12-07", "2026-12-08")).toBe("개봉 전");
    expect(missingLabel("2026-12-08", "2026-12-08")).toBe("10위 밖");
  });
  it("지도에 모든 지역이 있다", () => {
    expect(Object.keys(korea.paths).sort()).toEqual(REGIONS.map(({ id }) => id).sort());
  });
});

describe("흥행 흐름 조회", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-24T03:00:00Z") });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("DATA_MODE", "live");
    vi.stubEnv("KOBIS_API_KEY", "test-key");
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (input) => {
      const { pathname, searchParams } = new URL(String(input));
      if (pathname.includes("searchMovieInfo")) {
        return Response.json({
          movieInfoResult: { movieInfo: { movieCd: "20260001", movieNm: "가상" } },
        });
      }
      const isOut =
        searchParams.get("targetDt") === "20261203" || searchParams.get("wideAreaCd") === "0105017";
      const movieCd = isOut ? "20269999" : "20260001";
      return Response.json({
        boxOfficeResult: {
          dailyBoxOfficeList: [{ rank: "1", movieCd, movieNm: "가", audiCnt: "10", audiAcc: "30" }],
        },
      });
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("날짜마다 한 번씩 저장 없이 조회하고 날짜 순서대로 내보낸다", async () => {
    const [head, ...days] = await Array.fromAsync(streamTrend());
    const dates = head && "dates" in head ? head.dates : [];
    const trend = buildTrend(
      "20260001",
      dates,
      days.map((line) => ("entries" in line ? line.entries : [])),
    );
    expect(trend.audience).toHaveLength(23);
    expect(trend.audience.map((value, index) => (value === null ? index : -1)).filter((index) => index >= 0)).toEqual([2]);
    expect(trend.totalAudience[0]).toBe(30);
    expect(fetchMock).toHaveBeenCalledTimes(23);
    for (const [, init] of fetchMock.mock.calls) expect(init).toMatchObject({ cache: "no-store" });
  });
  it("전국과 지역마다 한 번씩 조회하고 10위 밖은 null로 둔다", async () => {
    const [head, ...regions] = await Array.fromAsync(streamRegions("20260001"));
    expect(head).toEqual({ date: "2026-12-23", nationwide: 10 });
    expect(regions).toHaveLength(17);
    expect(regions).toContainEqual({ id: "sejong", audience: null });
    expect(regions).toContainEqual({ id: "seoul", audience: 10 });
    expect(fetchMock).toHaveBeenCalledTimes(18);
  });
  it("받는 쪽이 멈추면 남은 날짜를 조회하지 않는다", async () => {
    const lines = streamTrend();
    await lines.next();
    await lines.next();
    await lines.return(undefined);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(10);
  });
  it("마지막 줄에 조회 시각이나 오류를 붙인다", async () => {
    const read = async () =>
      (await streamLines("시험", streamTrend()).text())
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
    const lines = await read();
    expect(lines).toHaveLength(25);
    expect(lines.at(-1)).toEqual({ fetchedAt: expect.any(String) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async () => Response.json({ faultInfo: { errorCode: "320010" } }));
    expect((await read()).at(-1)).toEqual({ error: expect.any(String) });
  });
  it("샘플의 마지막 날은 박스오피스와 같고 외부에 요청하지 않는다", async () => {
    vi.stubEnv("DATA_MODE", "sample");
    const last = (await Array.fromAsync(streamTrend())).at(-1);
    expect(last).toMatchObject({
      entries: expect.arrayContaining([
        expect.objectContaining({ kobisMovieCd: "SAMPLE02", audience: 52_140 }),
      ]),
    });
    const regions = await Array.fromAsync(streamRegions("SAMPLE02"));
    expect(regions[0]).toMatchObject({ nationwide: 52_140 });
    const counts = regions.map((line) => ("audience" in line ? (line.audience ?? 0) : 0));
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(52_140);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
