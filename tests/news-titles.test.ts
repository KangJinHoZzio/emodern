import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewsTitles } from "@/components/NewsSection";

const item = (name: string) => ({
  titleHtml: name,
  descriptionHtml: "",
  url: "https://news.example.com/",
  publishedDate: "2026-12-23",
});
const render = (total: number) => {
  const items = ["첫째", "둘째", "셋째"].slice(0, total).map(item);
  const html = renderToStaticMarkup(createElement(NewsTitles, { items, total }));
  return {
    titles: ["첫째", "둘째", "셋째"].filter((name) => html.includes(name)),
    more: /<\/ul><p[^>]*>(.*)<\/p>$/.exec(html)?.[1] ?? null,
  };
};

describe("검색 목록의 기사", () => {
  it("앞의 2건만 보여주고, 더 있으면 마지막 줄에 남은 건수를 적는다", () => {
    expect(render(0)).toEqual({ titles: [], more: null });
    expect(render(1)).toEqual({ titles: ["첫째"], more: null });
    expect(render(2)).toEqual({ titles: ["첫째", "둘째"], more: null });
    expect(render(3)).toEqual({ titles: ["첫째", "둘째"], more: "외 1건" });
    expect(render(1_234)).toEqual({ titles: ["첫째", "둘째"], more: "외 1,232건" });
  });
});
