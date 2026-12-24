import "server-only";
import { KOBIS_BATCH_SIZE } from "@/config/api";
import {
  KOBIS_LIST_SIZE,
  MAX_LIST_CALLS,
  MAX_SORTED_MOVIES,
  ORDER_MARGIN_DAYS,
  ORDER_SAMPLE_SIZE,
  SEARCH_PAGE_SIZE,
} from "@/config/search";
import { mapInBatches } from "@/lib/batches";
import { addDays, todayInKorea } from "@/lib/dates";
import { isAllYears, isPosterOnly } from "@/lib/search";
import { getKobisSearchPart, type SearchPart, type SearchRow } from "@/server/kobis/client";
import type { KobisSearchPage, SearchQuery } from "@/types/movie";

/** 성인물을 거르기 전의 검색 목록. 받은 응답은 요청 하나가 끝나면 사라집니다. */
export interface SearchSource {
  /** position부터 이어지는 행. 끝이거나 조회 한도에 걸리면 빈 배열 */
  read(position: number): Promise<SearchRow[]>;
  /** read를 부른 뒤의 값 */
  summary(): Pick<KobisSearchPage, "total" | "order" | "isCapped">;
}

/** 한 쪽을 채울 때 미리 확보해 둘 행 수. 절반가량이 성인물이고 포스터도 없는 영화가 많아 넉넉히 잡습니다. */
const LOOKAHEAD = SEARCH_PAGE_SIZE * 2;
const POSTER_LOOKAHEAD = SEARCH_PAGE_SIZE * 5;

/** KOBIS가 준 순서 그대로 읽습니다. */
function kobisOrderSource(query: SearchQuery, first: SearchPart): SearchSource {
  let calls = 0;
  return {
    async read(position) {
      if (position >= first.total || calls >= MAX_LIST_CALLS) return [];
      calls += 1;
      const part = Math.floor(position / KOBIS_LIST_SIZE) + 1;
      const { rows } = part === 1 ? first : await getKobisSearchPart(query, part);
      return rows.slice(position % KOBIS_LIST_SIZE);
    },
    summary: () => ({ total: first.total, order: "kobis", isCapped: false }),
  };
}

function byNewest({ movie: a }: SearchRow, { movie: b }: SearchRow): number {
  // 개봉일이 없으면 맨 뒤로 보내고, 같은 날은 영화코드로 순서를 고정합니다.
  return (
    (b.openDate ?? "").localeCompare(a.openDate ?? "") ||
    b.kobisMovieCd.localeCompare(a.kobisMovieCd)
  );
}

/**
 * 개봉일순으로 읽습니다. KOBIS 목록은 대체로 최근 개봉순이라, 앞에서부터 받으면서
 * 뒤에 더 최근 영화가 나올 수 없는 날짜까지만 순서가 확정됐다고 보고 내줍니다.
 */
function sortedSource(query: SearchQuery, parts: SearchPart[]): SearchSource {
  const today = todayInKorea(new Date());
  const isUpcoming = query.years === "upcoming";
  const isReleasedOnly = query.years === "recent" && !isAllYears(query);
  const isFuture = ({ movie }: SearchRow) => movie.openDate !== null && movie.openDate > today;
  let settled: SearchRow[] = [];
  let futureCount = 0;
  let isEnded = false;

  /** 이 날짜보다 뒤에 개봉한 영화는 모두 받았습니다. 아직 알 수 없으면 null */
  function settledAfter(): string | null {
    // 재개봉작 한두 편의 옛 날짜로 정하지 않도록 넉넉히 모아서 봅니다.
    const dates = parts.flatMap(({ rows }) => rows.flatMap(({ movie }) => movie.openDate ?? []));
    const latest = dates.slice(-ORDER_SAMPLE_SIZE).sort().at(-1);
    return latest && dates.length >= ORDER_SAMPLE_SIZE ? addDays(latest, ORDER_MARGIN_DAYS) : null;
  }

  function settle() {
    const last = parts.at(-1);
    if (!last) return;
    const rows = parts.flatMap((part) => part.rows);
    isEnded = last.rows.length === 0 || parts.length * KOBIS_LIST_SIZE >= last.total;
    const bound = settledAfter();
    futureCount = rows.filter(isFuture).length;
    if (isUpcoming) {
      if (!isEnded && (bound === null || bound > today)) return;
      isEnded = true;
      settled = rows.filter(isFuture).sort(byNewest).reverse();
      return;
    }
    settled = rows
      .filter(
        (row) =>
          !(isReleasedOnly && isFuture(row)) &&
          (isEnded || (bound !== null && row.movie.openDate !== null && row.movie.openDate > bound)),
      )
      .sort(byNewest);
  }

  async function loadUpTo(count: number) {
    const total = parts[0]?.total ?? Infinity;
    const end = Math.min(count, Math.ceil(total / KOBIS_LIST_SIZE));
    const numbers = Array.from({ length: end - parts.length }, (_, i) => parts.length + i + 1);
    const loaded = await mapInBatches(numbers, KOBIS_BATCH_SIZE, (part) =>
      getKobisSearchPart(query, part),
    );
    parts.push(...loaded);
    settle();
  }

  settle();
  return {
    async read(position) {
      if (position >= MAX_SORTED_MOVIES) return [];
      const wanted = position + (isPosterOnly(query) ? POSTER_LOOKAHEAD : LOOKAHEAD);
      while (!isEnded && settled.length < wanted) {
        // 검색어가 있으면 결과가 적을 수 있어 한 번 받아 보고 정합니다.
        const isFirst = parts.length === 0;
        if (isFirst && query.text) await loadUpTo(1);
        else await loadUpTo(Math.max(parts.length, Math.ceil(wanted / KOBIS_LIST_SIZE)) + 2);
      }
      return settled.slice(position, MAX_SORTED_MOVIES);
    },
    summary() {
      const listed = parts[0]?.total ?? 0;
      const total = isUpcoming ? settled.length : listed - (isReleasedOnly ? futureCount : 0);
      return {
        total: Math.min(total, MAX_SORTED_MOVIES),
        order: isUpcoming ? "soonest" : "newest",
        isCapped: total > MAX_SORTED_MOVIES,
      };
    },
  };
}

export async function openSearchSource(query: SearchQuery): Promise<SearchSource> {
  if (!isAllYears(query)) return sortedSource(query, []);
  // 다 볼 수 없을 만큼 많으면 오래된 영화가 빠지지 않게 KOBIS 순서로 끝까지 보여줍니다.
  const first = await getKobisSearchPart(query, 1);
  return first.total <= MAX_SORTED_MOVIES
    ? sortedSource(query, [first])
    : kobisOrderSource(query, first);
}
