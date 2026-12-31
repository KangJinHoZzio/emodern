import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDailyBoxOffice } from "@/server/kobis/client";

const code = readFileSync("apps-script/Code.gs", "utf8");
const KEY = "test-secret-key";
const ENTRIES = [
  { rank: "1", movieCd: "20260001", movieNm: "시험 영화", openDt: "2026-12-20", audiCnt: "100", audiAcc: "300", scrnCnt: "10", showCnt: "20" },
  { rank: "2", movieCd: "20260002", movieNm: "개봉일 없는 영화", openDt: " ", audiCnt: "5", audiAcc: "0", scrnCnt: "1", showCnt: "2" },
];
let reply: unknown;
let properties: Record<string, string>;
let isLockFree: boolean;
const fetchUrl = vi.fn((_url: string, _options?: unknown) => ({ getContentText: () => (typeof reply === "string" ? reply : JSON.stringify(reply)) }));
const log = vi.fn();
let tmdb: Record<string, unknown[]>;
const TOKEN = "test-tmdb-token";
const fetchAll = vi.fn((requests: { url: string; headers: Record<string, string> }[]) =>
  requests.map(({ url }) => {
    const results = tmdb[new URL(url).searchParams.get("query") ?? ""];
    return { getResponseCode: () => (results ? 200 : 500), getContentText: () => JSON.stringify({ results }) };
  }),
);

/** 구글이 제공하는 기능을 흉내 내 Code.gs를 그대로 실행합니다. */
function open() {
  const store = {
    getProperty: (name: string) => properties[name] ?? null,
    setProperty: (name: string, value: string) => { properties[name] = value; },
  };
  const output = { text: "", type: "", setMimeType(type: string) { this.type = type; return this; } };
  const run = new Function("ContentService", "PropertiesService", "LockService", "UrlFetchApp", "console", `${code}\nreturn doGet();`);
  const result = run(
    { MimeType: { JSON: "json" }, createTextOutput: (text: string) => Object.assign(output, { text }) },
    { getScriptProperties: () => store },
    { getScriptLock: () => ({ tryLock: () => isLockFree, releaseLock: () => {} }) },
    { fetch: fetchUrl, fetchAll },
    { log, error: log },
  ) as typeof output;
  expect(result.type).toBe("json");
  expect(result.text).not.toContain(KEY);
  expect(result.text).not.toContain(TOKEN);
  return JSON.parse(result.text) as { error?: string; data?: unknown[]; baseDate?: string; posters?: { title: string }[] };
}

beforeEach(() => {
  // 한국 시간 12월 25일 0시 30분
  vi.useFakeTimers({ now: new Date("2026-12-24T15:30:00Z"), toFake: ["Date"] });
  reply = { boxOfficeResult: { dailyBoxOfficeList: ENTRIES } };
  properties = { KOBIS_API_KEY: KEY };
  isLockFree = true;
  tmdb = {};
  fetchUrl.mockClear();
  fetchAll.mockClear();
  log.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("앱스 스크립트 중간 서버", () => {
  it("한국 시간 어제 순위를 한 번 조회해 PC 서버와 똑같은 모양으로 준다", async () => {
    const result = open();
    expect(fetchUrl).toHaveBeenCalledTimes(1);
    expect(fetchUrl.mock.calls[0]?.[0]).toContain("targetDt=20261224&");
    vi.stubEnv("KOBIS_API_KEY", KEY);
    vi.stubGlobal("fetch", async () => Response.json(reply));
    const { posters, ...ranking } = result;
    expect(posters).toEqual([]);
    expect(fetchAll).not.toHaveBeenCalled();
    expect(ranking).toEqual(await getDailyBoxOffice("2026-12-24"));
  });
  it("제목과 한국 개봉일이 맞는 영화가 하나일 때만 포스터를 넣는다", () => {
    properties.TMDB_READ_ACCESS_TOKEN = TOKEN;
    const movie = { id: 7, title: "시험영화!", release_date: "2026-12-22", poster_path: "/a.jpg" };
    const pick = (...results: unknown[]) => {
      tmdb = { "시험 영화": results, "개봉일 없는 영화": [{ ...movie, title: "개봉일 없는 영화" }] };
      return open().posters;
    };
    expect(pick(movie)).toEqual([{ tmdbId: 7, title: "시험영화!", posterPath: "/a.jpg" }]);
    expect(fetchAll.mock.calls[0]?.[0][0]?.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(pick({ ...movie, release_date: "1986-09-02" }, movie)).toHaveLength(1);
    expect(pick({ ...movie, title: "다른 영화" })).toEqual([]);
    expect(pick({ ...movie, release_date: "" })).toEqual([]);
    expect(pick({ ...movie, poster_path: null })).toEqual([]);
    expect(pick(movie, { ...movie, id: 8 })).toEqual([]);
  });
  it("TMDB가 실패해도 순위는 보내고 토큰을 기록하지 않는다", () => {
    properties.TMDB_READ_ACCESS_TOKEN = TOKEN;
    expect(open()).toMatchObject({ data: [{ rank: 1 }, { rank: 2 }], posters: [] });
    fetchAll.mockImplementationOnce(() => { throw new Error(TOKEN); });
    expect(open()).toMatchObject({ data: [{ rank: 1 }, { rank: 2 }], posters: [] });
    expect(JSON.stringify(log.mock.calls)).not.toContain(TOKEN);
  });
  it("결과는 저장하지 않고 횟수만 남긴다", () => {
    open();
    expect(Object.keys(properties).sort()).toEqual(["KOBIS_API_KEY", "USAGE"]);
    expect(properties.USAGE).not.toContain("영화");
  });
  it("1분에 20회까지만 부르고 1분 뒤 다시 받는다", () => {
    for (let count = 0; count < 20; count += 1) expect(open().data).toHaveLength(2);
    expect(open().error).toContain("1분 뒤");
    expect(fetchUrl).toHaveBeenCalledTimes(20);
    vi.setSystemTime(Date.now() + 60_000);
    expect(open().data).toHaveLength(2);
  });
  it("하루 400회에서 멈추고 한국 날짜가 바뀌면 다시 받는다", () => {
    properties.USAGE = JSON.stringify({ date: "2026-12-25", count: 399, minute: 0, minuteCount: 0, stopped: false });
    expect(open().data).toHaveLength(2);
    expect(open().error).toContain("한도");
    expect(fetchUrl).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date("2026-12-25T15:00:00Z"));
    expect(open().baseDate).toBe("2026-12-25");
  });
  it("KOBIS가 이용량 초과로 답하면 그날은 더 부르지 않는다", () => {
    reply = { faultInfo: { errorCode: "320011" } };
    expect(open().error).toContain("한도");
    expect(open().error).toContain("한도");
    expect(fetchUrl).toHaveBeenCalledTimes(1);
  });
  it("키가 없거나 동시에 몰리면 KOBIS를 부르지 않는다", () => {
    isLockFree = false;
    expect(open().error).toContain("1분 뒤");
    properties = {};
    expect(open().error).toBe("지금 불러올 수 없습니다");
    expect(fetchUrl).not.toHaveBeenCalled();
  });
  it("연결 실패나 이상한 응답은 안내로 바꾸고 기록에 키를 남기지 않는다", () => {
    fetchUrl.mockImplementationOnce((url) => { throw new Error(`연결 실패 ${url}`); });
    expect(open().error).toBe("지금 불러올 수 없습니다");
    for (const strange of ["<html>", {}, { faultInfo: { errorCode: "320010" } }]) {
      reply = strange;
      expect(open().error).toBe("지금 불러올 수 없습니다");
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });
});
