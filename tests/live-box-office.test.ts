import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/box-office/route";
import { BoxOfficeTable } from "@/components/BoxOfficeTable";
import { CoverFlow } from "@/components/CoverFlow";
import { LiveBoxOffice } from "@/components/LiveBoxOffice";
import { TitlePoster } from "@/components/TitlePoster";
import { VISITOR_LIMIT, VISITOR_WINDOW_MS } from "@/config/api";
import { KOBIS_LIMIT_NOTICE, LOAD_FAILED, TOO_MANY_VISITS } from "@/config/notices";

const SITE = "https://kangjinhozzio.github.io";
const fetchMock = vi.fn<typeof fetch>();
let visitor = 0;
const ask = (headers: Record<string, string>, ip = `test-${(visitor += 1)}`) =>
  GET(new Request("https://api.example/api/box-office", { headers: { "x-forwarded-for": ip, ...headers } }));
const reply = (body: unknown) => fetchMock.mockImplementation(async () => Response.json(body));
const ENTRY = { rank: "1", movieCd: "20260001", movieNm: "시험 영화", openDt: "2026-12-20", audiCnt: "100", audiAcc: "300", scrnCnt: "10", showCnt: "20" };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T15:30:00Z"), toFake: ["Date"] });
  vi.stubEnv("DATA_MODE", "sample");
  vi.stubEnv("KOBIS_API_KEY", "test-secret-key");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset();
  delete (globalThis as { kobisCalls?: unknown }).kobisCalls;
  reply({ boxOfficeResult: { dailyBoxOfficeList: [ENTRY] } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("실제 박스오피스 조회", () => {
  it("샘플 모드에서도 한국 시간 어제 순위를 KOBIS 한 번으로 주고 저장하지 않게 한다", async () => {
    const response = await ask({ origin: SITE });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("access-control-allow-origin")).toBe(SITE);
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ source: "kobis", baseDate: "2026-12-24", data: [{ rank: 1, title: "시험 영화", audience: 100 }] });
    expect(text).not.toContain("test-secret-key");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("targetDt=20261224");
  });
  it("같은 사이트의 요청은 받고, 다른 사이트나 직접 부른 요청은 KOBIS를 부르지 않고 거절한다", async () => {
    expect((await ask({ "sec-fetch-site": "same-origin" })).status).toBe(200);
    fetchMock.mockClear();
    const outsiders: Record<string, string>[] = [{}, { origin: "https://other.example" }, { origin: `${SITE}.other.example` }];
    for (const headers of outsiders) {
      const response = await ask(headers);
      expect(response.status).toBe(403);
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("연달아 누르면 1분 동안 막고 다른 방문자는 막지 않는다", async () => {
    for (let count = 0; count < VISITOR_LIMIT; count += 1) {
      expect((await ask({ origin: SITE }, "same")).status).toBe(200);
    }
    const blocked = await ask({ origin: SITE }, "same");
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: TOO_MANY_VISITS });
    expect((await ask({ origin: SITE }, "other")).status).toBe(200);
    vi.setSystemTime(Date.now() + VISITOR_WINDOW_MS);
    expect((await ask({ origin: SITE }, "same")).status).toBe(200);
  });
  it("한도 초과와 그 밖의 오류를 구분해 알리고 원인은 숨긴다", async () => {
    reply({ faultInfo: { errorCode: "320010" } });
    const failed = await ask({ origin: SITE });
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: LOAD_FAILED });
    reply({ faultInfo: { errorCode: "320011" } });
    expect(await (await ask({ origin: SITE })).json()).toEqual({ error: KOBIS_LIMIT_NOTICE });
  });
});

describe("실제 박스오피스 버튼", () => {
  it("실제 순위도 포스터 줄과 표로 그리되 외부 이미지와 링크는 쓰지 않는다", () => {
    const covers = [1, 2, 3].map((rank) => ({ id: `${rank}`, title: `시험 ${rank}`, poster: createElement(TitlePoster, { title: `시험 ${rank}`, rank }) }));
    const html = renderToStaticMarkup(createElement(CoverFlow, { covers }));
    expect(html.match(/title-poster/g)).toHaveLength(3);
    expect(html).toContain("다음 포스터");
    expect(html).not.toMatch(/<a |<img/);
  });
  it("누르기 전에는 샘플과 버튼만 보여주고 조회하지 않는다", () => {
    const html = renderToStaticMarkup(createElement(LiveBoxOffice, { title: "박스오피스", children: "샘플 순위" }));
    expect(html).toContain("실시간 업데이트");
    expect(html).toContain("샘플 순위");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("GitHub Pages에서 서버 주소가 비어 있으면 버튼을 숨긴다", async () => {
    vi.stubEnv("NEXT_PUBLIC_BOX_OFFICE_API", "");
    vi.resetModules();
    const { LiveBoxOffice: Hidden } = await import("@/components/LiveBoxOffice");
    const html = renderToStaticMarkup(createElement(Hidden, { title: "박스오피스", children: "샘플 순위" }));
    expect(html).not.toContain("<button");
    expect(html).toContain("샘플 순위");
  });
  it("상세 화면이 없는 실제 영화에는 링크를 걸지 않는다", () => {
    const entry = { rank: 1, kobisMovieCd: "20260001", title: "시험 영화", openDate: null, audience: 100, totalAudience: 300, screens: 60, showings: 20 };
    const html = renderToStaticMarkup(createElement(BoxOfficeTable, { entries: [entry], baseDate: "2026-12-24", isLinked: false }));
    expect(html).toContain("시험 영화");
    expect(html).not.toContain("<a ");
  });
});
