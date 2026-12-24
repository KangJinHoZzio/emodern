import Link from "next/link";
import { MAX_SEARCH_PAGES } from "@/config/search";
import { searchHref } from "@/lib/search";
import type { SearchQuery } from "@/types/movie";

/**
 * 성인물을 뺀 만큼 쪽마다 살펴본 편수가 달라 전체 쪽수는 알 수 없습니다.
 * 미리 불러오기를 끄면 누르지 않은 쪽 때문에 KOBIS를 부르지 않습니다.
 */
export function Pager({ query, nextStart }: { query: SearchQuery; nextStart: number | null }) {
  const { starts } = query;
  const page = starts.length + 1;
  if (page === 1 && nextStart === null) return null;
  return (
    <nav className="pager" aria-label="검색 결과 쪽">
      {page > 1 && (
        <Link href={searchHref(query, starts.slice(0, -1))} prefetch={false}>
          이전
        </Link>
      )}
      <span>{page.toLocaleString("ko-KR")}쪽</span>
      {nextStart !== null && page < MAX_SEARCH_PAGES && (
        <Link href={searchHref(query, [...starts, nextStart])} prefetch={false}>
          다음
        </Link>
      )}
    </nav>
  );
}
