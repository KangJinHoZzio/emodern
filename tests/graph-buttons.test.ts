import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { InterestPanel } from "@/components/trend/InterestPanel";
import { TrendPanel } from "@/components/trend/TrendPanel";

const isStarted = vi.fn<(started: boolean) => void>();
vi.mock("@/components/trend/useLines", () => ({
  useLines: (_movieCd: string, _api: string, started: boolean) => {
    isStarted(started);
    return { lines: [], fetchedAt: null, error: null, retry: () => {} };
  },
}));

describe("흥행 흐름과 검색 관심도", () => {
  it.each([
    ["이번 달 순위 보기", createElement(TrendPanel, { movieCd: "SAMPLE01", openDate: "2026-12-20" })],
    ["성별·나이대별 검색 비중 보기", createElement(InterestPanel, { movieCd: "SAMPLE01" })],
  ])("누르기 전에는 '%s' 버튼만 보여주고 조회하지 않는다", (label, panel) => {
    isStarted.mockClear();
    const html = renderToStaticMarkup(panel);
    expect(html).toContain(`<button type="button">${label}</button>`);
    expect(html).not.toContain("자료를 받는 중");
    expect(isStarted.mock.calls).toEqual([[false]]);
  });
});
