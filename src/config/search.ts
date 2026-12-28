/** 검색 화면이 기본으로 보여주는 첫 개봉연도 */
export const SEARCH_START_YEAR = 2000;

/** 한 쪽에 보여줄 영화 수. 늘리면 포스터를 찾는 TMDB 요청도 함께 늘어납니다. */
export const SEARCH_PAGE_SIZE = 20;

/** 검색 목록의 영화마다 보여줄 기사 수. 영화 수만큼 네이버를 조회합니다. */
export const ROW_NEWS_COUNT = 2;

/** 검색에서 항상 빼는 KOBIS 장르. "성인물(에로)"처럼 이 말이 들어 있으면 뺍니다. */
export const ADULT_GENRE = "성인물";

/**
 * KOBIS가 성인물로 분류하지 않은 성인물을 찾는 단서. 제목에 무삭제가 있거나, 장르가 이 중
 * 하나이거나 비어 있으면 관람등급과 배역까지 확인합니다(src/server/adult-filter.ts).
 */
export const SUSPECT_GENRES = ["멜로", "드라마", "기타"];
export const UNCUT_TITLE = "무삭제";
export const ADULTS_ONLY_RATING = "청소년관람불가";

/** KOBIS가 한 번에 주는 최대 편수 */
export const KOBIS_LIST_SIZE = 100;

/** 개봉일순 목록에서 다루는 최근 영화 수. 뒤로 갈수록 KOBIS를 더 많이 부르므로 제한합니다. */
export const MAX_SORTED_MOVIES = 3_000;

/**
 * KOBIS 목록은 대체로 최근 개봉순이지만 며칠씩 어긋납니다(2026-12-24 확인).
 * 개봉일이 있는 영화 중 마지막으로 받은 100편의 가장 늦은 개봉일에 이 날수를 더한 날보다 뒤만 순서가 확정됐다고 봅니다.
 */
export const ORDER_MARGIN_DAYS = 7;
export const ORDER_SAMPLE_SIZE = 100;

/** 한 쪽에 KOBIS를 부르는 최대 횟수. 목록은 KOBIS 순서로 볼 때만 제한합니다. */
export const MAX_LIST_CALLS = 3;
export const MAX_AUDIT_CALLS = 40;

/** 둘러보는 목록에서 포스터가 없는 영화를 뺄지. 첫 쪽이 8.2초 걸려(2026-12-28 측정, 기준 7초) 꺼 두었습니다. */
export const IS_POSTER_ONLY_LIST: boolean = false;

/** 포스터가 있는 영화만 보여줄 때, 한 쪽을 채우려고 TMDB에서 확인하는 최대 편수와 동시에 확인할 편수 */
export const MAX_POSTER_CHECKS = 100;
export const POSTER_CHECK_LANES = 12;

/** 이어 볼 수 있는 최대 쪽수. 앞쪽들의 시작 위치를 주소에 담으므로 길이를 제한합니다. */
export const MAX_SEARCH_PAGES = 500;
