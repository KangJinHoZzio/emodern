import { IS_POSTER_ONLY_LIST, MAX_SEARCH_PAGES, SEARCH_START_YEAR } from "@/config/search";
import { formatCount } from "@/lib/format";
import type { KobisSearchPage, SearchQuery } from "@/types/movie";

type Params = Record<string, string | string[] | undefined>;

/** "20.63"처럼 커지는 위치 목록만 받습니다. 하나라도 이상하면 첫 쪽으로 봅니다. */
function parseStarts(value: Params[string]): number[] {
  if (typeof value !== "string" || !/^[1-9]\d{0,6}(\.[1-9]\d{0,6})*$/.test(value)) return [];
  const starts = value.split(".").map(Number);
  const isIncreasing = starts.every((start, index) => index === 0 || start > (starts[index - 1] ?? 0));
  return isIncreasing && starts.length < MAX_SEARCH_PAGES ? starts : [];
}

/** 연도를 고르지 않고 제목이나 감독으로 찾으면 전체 기간에서 찾습니다. */
export function isAllYears({ text, years }: Pick<SearchQuery, "text" | "years">): boolean {
  return years === "recent" && text !== "";
}

/** 포스터가 있는 영화만 보여줄 목록인지. 직접 찾을 때와 개봉 예정은 켜져 있어도 모두 보여줍니다. */
export function isPosterOnly({ text, years }: Pick<SearchQuery, "text" | "years">): boolean {
  return IS_POSTER_ONLY_LIST && text === "" && years !== "upcoming";
}

/** 주소의 검색 조건을 읽습니다. 잘못된 값은 기본값으로 바꿉니다. */
export function parseSearchQuery(params: Params, currentYear: number): SearchQuery {
  const year = Number(params.year);
  return {
    by: params.by === "director" ? "director" : "title",
    text: typeof params.q === "string" ? params.q.trim() : "",
    years:
      params.year === "upcoming"
        ? "upcoming"
        : Number.isInteger(year) && year >= SEARCH_START_YEAR && year <= currentYear
          ? year
          : "recent",
    starts: parseStarts(params.from),
  };
}

/** 같은 조건에서 쪽만 바꾼 주소 */
export function searchHref({ by, text, years }: SearchQuery, starts: number[]): string {
  const params = new URLSearchParams({ by });
  if (text) params.set("q", text);
  if (years !== "recent") params.set("year", String(years));
  if (starts.length > 0) params.set("from", starts.join("."));
  return `/search?${params}`;
}

function describeRange(query: SearchQuery): string {
  if (isAllYears(query)) return "전체 기간에서 찾은 결과";
  if (query.years === "upcoming") return "개봉 예정작";
  return query.years === "recent" ? "최근 개봉작" : `${query.years}년 개봉작`;
}

const ORDER_NAMES: Record<KobisSearchPage["order"], string> = {
  newest: "최신순",
  soonest: "가까운 개봉일순",
  kobis: "결과가 많아 개봉일순이 아닌 KOBIS 순서",
};

/** 결과의 범위, 편수, 순서. 성인물을 다 세지 못한 편수는 빼기 전 편수라고 밝힙니다. */
export function describeResults(
  query: SearchQuery,
  { total, isTotalWithAdult, order, isCapped }: Omit<KobisSearchPage, "movies" | "nextStart" | "posterFilter">,
): string {
  const range = describeRange(query);
  if (isCapped) return `${range} · ${ORDER_NAMES[order]} ${formatCount(total)}편 중 성인물 제외`;
  const count = `${isTotalWithAdult ? "성인물 제외 전 " : ""}${formatCount(total)}편`;
  return `${range} · ${count} · ${ORDER_NAMES[order]}`;
}
