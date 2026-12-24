import "server-only";
import { KOBIS_BATCH_SIZE } from "@/config/api";
import {
  MAX_AUDIT_CALLS,
  MAX_POSTER_CHECKS,
  POSTER_CHECK_LANES,
  SEARCH_PAGE_SIZE,
} from "@/config/search";
import { mapInBatches, mapInOrder } from "@/lib/batches";
import { isPosterOnly } from "@/lib/search";
import { checkSuspect } from "@/server/adult-filter";
import type { SearchRow } from "@/server/kobis/client";
import { findLinkedTmdbMovieFromSearch } from "@/server/link-movie";
import { openSearchSource, type SearchSource } from "@/server/search-source";
import type { Fetched, KobisSearchPage, KobisSearchResult, SearchQuery } from "@/types/movie";

/** 앞에서부터 일반 영화가 될 수 있는 행이 wanted개, 확인할 행이 audits개를 넘지 않게 자릅니다. */
function takeRows(rows: SearchRow[], wanted: number, audits: number): SearchRow[] {
  let candidates = 0;
  let suspects = 0;
  const end = rows.findIndex(({ kind }) => {
    if (kind !== "adult") candidates += 1;
    if (kind === "suspect") suspects += 1;
    return candidates > wanted || suspects > audits;
  });
  return end === -1 ? rows : rows.slice(0, end);
}

/** 채운 한 쪽과, 마지막으로 살펴본 행 바로 뒤의 위치 */
interface Scan extends Pick<KobisSearchPage, "movies" | "posterFilter"> {
  position: number;
}

/** 확인하지 못한 영화(failed)는 잘못 빼지 않도록 남깁니다. */
async function checkPoster({
  kind,
  movie,
}: SearchRow): Promise<"adult" | "found" | "missing" | "failed"> {
  if (kind === "adult") return "adult";
  try {
    const linked = await findLinkedTmdbMovieFromSearch(movie);
    return linked?.data.posterPath ? "found" : "missing";
  } catch {
    return "failed";
  }
}

/**
 * 포스터가 있는 영화만 모읍니다. 성인물인지 더 확인할 영화는 TMDB와 연결되지 않은 영화뿐이라
 * 여기서 함께 빠지므로 KOBIS 관람등급을 조회하지 않습니다.
 */
async function scanPosters(source: SearchSource, start: number): Promise<Scan> {
  const movies: KobisSearchResult[] = [];
  let position = start;
  let checks = 0;
  let failures = 0;
  const isFull = () => movies.length === SEARCH_PAGE_SIZE || checks === MAX_POSTER_CHECKS;

  while (!isFull()) {
    const rows = await source.read(position);
    if (rows.length === 0) break;
    let index = 0;
    for await (const result of mapInOrder(rows, POSTER_CHECK_LANES, checkPoster)) {
      const row = rows[index];
      index += 1;
      position += 1;
      if (!row || result === "adult") continue;
      checks += 1;
      if (result === "failed") failures += 1;
      if (result !== "missing") movies.push(row.movie);
      if (isFull()) break;
    }
  }
  const isDown = checks > 0 && failures === checks;
  return { movies, position, posterFilter: isDown ? "failed" : "on" };
}

async function scanAll(source: SearchSource, start: number): Promise<Scan> {
  const movies: KobisSearchResult[] = [];
  let position = start;
  let audits = MAX_AUDIT_CALLS;
  let isStopped = false;

  while (!isStopped && movies.length < SEARCH_PAGE_SIZE) {
    let rows = await source.read(position);
    if (rows.length === 0) break;
    while (rows.length > 0) {
      const taken = takeRows(rows, SEARCH_PAGE_SIZE - movies.length, audits);
      if (taken.length === 0) {
        isStopped = true;
        break;
      }
      const suspects = taken.filter(({ kind }) => kind === "suspect").map(({ movie }) => movie);
      const verdicts = await mapInBatches(suspects, KOBIS_BATCH_SIZE, checkSuspect);
      const adults = new Set(suspects.filter((_, index) => verdicts[index]?.isAdult));
      movies.push(
        ...taken
          .filter(({ kind, movie }) => kind !== "adult" && !adults.has(movie))
          .map(({ movie }) => movie),
      );
      audits -= verdicts.filter(({ isAudited }) => isAudited).length;
      position += taken.length;
      rows = rows.slice(taken.length);
    }
  }
  return { movies, position, posterFilter: "off" };
}

/**
 * KOBIS에는 장르를 빼는 조건이 없어, 목록을 앞에서부터 거르며 한 쪽을 채웁니다.
 * 다음 쪽은 마지막으로 살펴본 행 바로 뒤에서 시작하므로 겹치거나 빠지지 않습니다.
 */
export async function scanSearch(query: SearchQuery): Promise<Fetched<KobisSearchPage>> {
  const source = await openSearchSource(query);
  const scan = isPosterOnly(query) ? scanPosters : scanAll;
  const { movies, position, posterFilter } = await scan(source, query.starts.at(-1) ?? 0);
  const { total, order, isCapped } = source.summary();
  const nextStart = position < total ? position : null;
  // 첫 쪽에서 끝까지 봤으면 뺀 뒤의 편수가 정확합니다.
  const isComplete = query.starts.length === 0 && nextStart === null;
  return {
    data: {
      total: isComplete ? movies.length : total,
      isTotalWithAdult: !isComplete,
      order,
      isCapped,
      posterFilter,
      nextStart,
      movies,
    },
    baseDate: null,
    fetchedAt: new Date().toISOString(),
    source: "kobis",
  };
}
