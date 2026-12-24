import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { splitHighlights } from "@/lib/highlight";
import { loadNews } from "@/server/movies";

const ID = "test-client-id";
const SECRET = "test-client-secret";
const fetchMock = vi.fn<typeof fetch>();

const article = (name: string, originallink: string) => ({
  title: `<b>${name}</b> 소식`,
  originallink,
  link: `https://news.example.com/${name}`,
  description: "가상의 기사 요약",
  pubDate: "Wed, 23 Dec 2026 23:30:00 +0900",
});

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("DATA_MODE", "live");
  vi.stubEnv("NAVER_CLIENT_ID", ID);
  vi.stubEnv("NAVER_CLIENT_SECRET", SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("관련 뉴스", () => {
  it("저장하지 않고 받은 순서대로 돌려주며, 주소에 키를 넣지 않는다", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ items: [article("b", "https://press.example.com/1"), article("a", "")] }),
    );
    expect(await loadNews("가상 영화")).toMatchObject({
      status: "loaded",
      items: [
        { titleHtml: "<b>b</b> 소식", url: "https://press.example.com/1", publishedDate: "2026-12-23" },
        { titleHtml: "<b>a</b> 소식", url: "https://news.example.com/a", publishedDate: "2026-12-23" },
      ],
    });
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    const url = new URL(String(input));
    expect(url.searchParams.get("query")).toBe("가상 영화 영화");
    expect(url.href).not.toContain(ID);
    expect(url.href).not.toContain(SECRET);
    expect(init).toMatchObject({ cache: "no-store" });
  });
  it("샘플 모드이거나 키가 하나라도 없으면 요청하지 않고 숨긴다", async () => {
    vi.stubEnv("DATA_MODE", "sample");
    expect(await loadNews("가상 영화")).toEqual({ status: "hidden" });
    vi.stubEnv("DATA_MODE", "live");
    vi.stubEnv("NAVER_CLIENT_SECRET", "");
    expect(await loadNews("가상 영화")).toEqual({ status: "hidden" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("네이버 장애는 상태로 알린다", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await loadNews("가상 영화")).toEqual({ status: "failed" });
  });
  it("강조된 글을 나누고 문자 표기를 글자로 바꾼다", () => {
    expect(splitHighlights("<b>가상\n영화</b> &quot;A&amp;B&quot; <b></b>&#39;&#x41;&apos;")).toEqual([
      { text: "가상\n영화", isMatch: true },
      { text: ' "A&B" ', isMatch: false },
      { text: "'A'", isMatch: false },
    ]);
    expect(splitHighlights("&amp;lt;i&gt;&nbsp;&copy;&#1114112;")).toEqual([
      { text: "&lt;i> &copy;&#1114112;", isMatch: false },
    ]);
  });
});
