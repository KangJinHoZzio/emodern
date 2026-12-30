export const REQUEST_TIMEOUT_MS = 10_000;
export const RETRY_DELAY_MS = 1_000;
export const MAX_RETRIES = 1;

/** 알려진 한도 3,000회(비공식)보다 낮게 잡은 하루 조회 중단선 */
export const KOBIS_DAILY_CALL_LIMIT = 2_500;

/** 그중 확인용 스크립트가 하루에 쓸 수 있는 횟수. 나머지는 화면 몫으로 남깁니다. */
export const KOBIS_SCRIPT_CALL_LIMIT = 500;

/** 실제 박스오피스(/api/box-office)를 부를 수 있는 다른 주소. GitHub Pages 사이트입니다. */
export const ALLOWED_ORIGINS = ["https://kangjinhozzio.github.io"];

/** 한 방문자가 1분에 실제 박스오피스를 조회할 수 있는 횟수 */
export const VISITOR_LIMIT = 5;
export const VISITOR_WINDOW_MS = 60_000;

/** KOBIS는 약관에 따라 캐시하지 않습니다. TMDB만 24시간 캐시합니다. */
export const TMDB_CACHE_SECONDS = 60 * 60 * 24;

/** 순위 변화와 지역별 조회에서 KOBIS에 동시에 보낼 요청 수 */
export const KOBIS_BATCH_SIZE = 9;

/** 포스터 줄에서 한꺼번에 매칭할 영화 수. TMDB에 요청이 몰리지 않게 나눕니다. */
export const POSTER_BATCH_SIZE = 5;

/** 상세 화면에 보여줄 뉴스 수 */
export const NEWS_COUNT = 5;

/** 검색 목록에서 네이버에 동시에 보낼 요청 수 */
export const NEWS_LANES = 5;
