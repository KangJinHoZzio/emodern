import "server-only";
import { ADULTS_ONLY_RATING, UNCUT_TITLE } from "@/config/search";
import { getKobisAudit } from "@/server/kobis/client";
import { findLinkedTmdbMovieFromSearch } from "@/server/link-movie";
import type { KobisSearchResult } from "@/types/movie";

/**
 * 청소년관람불가뿐이고 배역 이름이 하나도 없는지. 성인물은 배우 이름만 있는 경우가 많습니다.
 * 제목에 무삭제가 있으면 등급만 봅니다.
 */
async function looksAdult({ kobisMovieCd, title }: KobisSearchResult): Promise<boolean> {
  const isUncut = title.includes(UNCUT_TITLE);
  // 상세를 조회하지 못하면 제목에 무삭제가 있을 때만 성인물로 봅니다.
  const audit = await getKobisAudit(kobisMovieCd).catch(() => null);
  if (!audit) return isUncut;
  const { ratings, hasRoles } = audit;
  const isAdultsOnly =
    ratings.length > 0 && ratings.every((rating) => rating === ADULTS_ONLY_RATING);
  return isAdultsOnly && (isUncut || !hasRoles);
}

/**
 * KOBIS 장르로는 걸러지지 않은 의심 영화가 성인물인지 판단합니다.
 * TMDB와 연결된 영화는 일반 영화로 보고 KOBIS 상세를 조회하지 않습니다.
 * TMDB 조회에 실패하면 잘못 빼지 않도록 남깁니다.
 */
export async function checkSuspect(
  movie: KobisSearchResult,
): Promise<{ isAdult: boolean; isAudited: boolean }> {
  try {
    if (await findLinkedTmdbMovieFromSearch(movie)) return { isAdult: false, isAudited: false };
  } catch {
    return { isAdult: false, isAudited: false };
  }
  return { isAdult: await looksAdult(movie), isAudited: true };
}
