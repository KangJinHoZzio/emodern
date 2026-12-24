import "server-only";

/**
 * 실제 API를 부르는 함수 모음. movies.ts는 이 파일로만 실제 API에 닿습니다.
 * GitHub Pages용 빌드는 이 파일을 src/static/live.ts로 바꿔 넣습니다(next.config.ts).
 */
export { hasNaverKeys } from "@/server/env";
export { getDailyAudience, getDailyBoxOffice, getKobisMovie } from "@/server/kobis/client";
export {
  findLinkedTmdbMovie,
  findLinkedTmdbMovieByCode,
  findLinkedTmdbMovieFromSearch,
} from "@/server/link-movie";
export { searchNews } from "@/server/naver/client";
export { getSearchRatios } from "@/server/naver/trend";
export { scanSearch } from "@/server/search-scan";
export { getTmdbReviews } from "@/server/tmdb/client";
export { getChannel } from "@/server/youtube/channel";
