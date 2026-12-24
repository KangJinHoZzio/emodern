import "server-only";
import { todayInKorea } from "@/lib/dates";
import { requireEnv } from "@/server/env";
import { fetchJson } from "@/server/http/fetch-json";
import type { NewsItem } from "@/types/movie";

const NEWS_URL = "https://naverapihub.apigw.ntruss.com/search/v1/news";

interface NewsResponse {
  total: number;
  items: {
    title: string;
    originallink: string;
    link: string;
    description: string;
    pubDate: string;
  }[];
}

/**
 * 뉴스를 정확도순으로 찾습니다. 네이버 약관(특약 1.2, 1.3)에 따라 저장하지 않고,
 * 받은 결과를 거르거나 순서를 바꾸지 않으며, AI에 입력하지 않습니다.
 */
export async function searchNews(query: string, count: number): Promise<{ items: NewsItem[]; total: number }> {
  const url = new URL(NEWS_URL);
  url.search = new URLSearchParams({ query, display: String(count), sort: "sim" }).toString();
  const { items, total } = await fetchJson<NewsResponse>("네이버", url, {
    cache: "no-store",
    headers: {
      "X-NCP-APIGW-API-KEY-ID": requireEnv("NAVER_CLIENT_ID"),
      "X-NCP-APIGW-API-KEY": requireEnv("NAVER_CLIENT_SECRET"),
    },
  });
  return {
    items: items.map((item) => ({
      titleHtml: item.title,
      descriptionHtml: item.description,
      url: item.originallink || item.link,
      publishedDate: todayInKorea(new Date(item.pubDate)),
    })),
    total,
  };
}
