import "server-only";
import { MATCH_THRESHOLDS, MATCH_WEIGHTS, MAX_CANDIDATES } from "@/config/matching";
import { decideMatch } from "@/matching/decide";
import { findManualLink } from "@/matching/links";
import { scoreCandidate } from "@/matching/score";
import { getKobisMovie } from "@/server/kobis/client";
import { getTmdbMovie, searchTmdbIds } from "@/server/tmdb/client";
import type { MatchCandidate, MovieLink } from "@/types/matching";
import type { Fetched, KobisMovie, KobisSearchResult, TmdbMovie } from "@/types/movie";

/** 자동 연결된 영화코드와 TMDB ID. ID만 메모리에 두며 서버를 끄면 사라집니다. */
const autoLinks = new Map<string, number>();

/** 직접 확인한 연결은 보지 않고 규칙만으로 판정합니다. 검증 스크립트도 이 함수를 씁니다. */
export async function matchMovie(movie: KobisMovie) {
  const titles = new Set([movie.title, movie.titleEn].filter((title) => title !== null));
  const found = await Promise.all([...titles].map(searchTmdbIds));
  // 한글 제목과 영문 제목의 결과를 번갈아 담아 어느 한쪽이 후보를 독차지하지 않게 합니다.
  const longest = Math.max(...found.map((ids) => ids.length));
  const interleaved = Array.from({ length: longest }, (_, index) =>
    found.flatMap((ids) => ids.slice(index, index + 1)),
  ).flat();
  const ids = [...new Set(interleaved)].slice(0, MAX_CANDIDATES);

  const tmdbMovies = await Promise.all(ids.map(getTmdbMovie));
  const candidates = tmdbMovies
    .map(({ data }) => scoreCandidate(movie, data))
    .sort((a, b) => b.total - a.total);
  const { decision, tmdbId } = decideMatch(candidates);
  return {
    decision,
    candidates,
    best: tmdbMovies.find(({ data }) => data.tmdbId === tmdbId) ?? null,
  };
}

async function getManualMovie(link: MovieLink): Promise<Fetched<TmdbMovie> | null> {
  return link.decision === "confirmed" && link.tmdbId !== null ? getTmdbMovie(link.tmdbId) : null;
}

/** KOBIS 영화와 확실히 연결되는 TMDB 영화를 찾습니다. 확실하지 않으면 null */
export async function findLinkedTmdbMovie(movie: KobisMovie): Promise<Fetched<TmdbMovie> | null> {
  const manual = findManualLink(movie.kobisMovieCd);
  if (manual) return getManualMovie(manual);
  const { decision, best } = await matchMovie(movie);
  if (decision !== "auto" || !best) return null;
  autoLinks.set(movie.kobisMovieCd, best.data.tmdbId);
  return best;
}

/** 검색에서 KOBIS 상세까지 확인했지만 연결되지 않은 영화코드. 서버를 끄면 사라집니다. */
const unlinkedCodes = new Set<string>();

/** 검색 결과에 없는 상영시간과 감독 영문 이름만 채우면 자동 연결될 수 있는 후보인지 */
function mayLinkWithDetail(best: MatchCandidate | undefined): boolean {
  if (!best || best.reviewReasons.some((reason) => reason !== "director")) return false;
  const { director, runtime } = MATCH_WEIGHTS;
  const missing = director + runtime - best.breakdown.director - best.breakdown.runtime;
  return best.total + missing >= MATCH_THRESHOLDS.auto;
}

/**
 * 검색 결과에 있는 값만으로 먼저 연결해 KOBIS 호출을 아낍니다.
 * "리차드"와 "리처드"처럼 감독 표기가 달라 떨어진 후보가 있을 때만 상세를 한 번 조회합니다.
 */
export async function findLinkedTmdbMovieFromSearch(
  result: KobisSearchResult,
): Promise<Fetched<TmdbMovie> | null> {
  const { kobisMovieCd } = result;
  const manual = findManualLink(kobisMovieCd);
  if (manual) return getManualMovie(manual);
  const tmdbId = autoLinks.get(kobisMovieCd);
  if (tmdbId !== undefined) return getTmdbMovie(tmdbId);
  if (unlinkedCodes.has(kobisMovieCd)) return null;

  const { decision, best, candidates } = await matchMovie({
    ...result,
    titleOriginal: null,
    runtimeMinutes: null,
    directors: result.directors.map((name) => ({ name, nameEn: null })),
    rating: null,
  });
  if (decision === "auto" && best) {
    autoLinks.set(kobisMovieCd, best.data.tmdbId);
    return best;
  }
  if (!mayLinkWithDetail(candidates[0])) return null;
  const linked = await findLinkedTmdbMovieByCode(kobisMovieCd);
  if (!linked) unlinkedCodes.add(kobisMovieCd);
  return linked;
}

/** 이미 연결된 영화는 ID로 바로 찾고, 처음 보는 영화만 KOBIS 상세를 조회해 매칭합니다. */
export async function findLinkedTmdbMovieByCode(
  kobisMovieCd: string,
): Promise<Fetched<TmdbMovie> | null> {
  const manual = findManualLink(kobisMovieCd);
  if (manual) return getManualMovie(manual);
  const tmdbId = autoLinks.get(kobisMovieCd);
  if (tmdbId !== undefined) return getTmdbMovie(tmdbId);
  const movie = await getKobisMovie(kobisMovieCd);
  return movie && findLinkedTmdbMovie(movie.data);
}
