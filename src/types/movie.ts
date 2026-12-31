import type { SegmentId } from "@/config/interest";
import type { RegionId } from "@/config/regions";

/** KOBIS와 TMDB 값은 섞지 않고 출처별 타입으로 따로 둡니다. */

export interface BoxOfficeEntry {
  rank: number;
  kobisMovieCd: string;
  title: string;
  /** YYYY-MM-DD, 개봉일이 없으면 null */
  openDate: string | null;
  audience: number;
  /** 개봉 후 누적 관객수. 자료에 없으면 null */
  totalAudience: number | null;
  screens: number;
  showings: number;
}

/** 한 영화의 일별 흥행. 날짜별 배열은 dates와 순서가 같고 받은 날까지만 있습니다. 10위 밖인 날은 null */
export interface Trend {
  dates: string[];
  audience: (number | null)[];
  totalAudience: (number | null)[];
  /** 기간 중 10위 안에 든 적이 있는 모든 영화의 순위 */
  movies: { kobisMovieCd: string; title: string; ranks: (number | null)[] }[];
}

/** 그 지역에서 10위 밖이면 null */
export interface RegionAudience {
  id: RegionId;
  audience: number | null;
}

/** 흥행 흐름 응답의 한 줄. 날짜 목록이 먼저 오고 하루치 순위가 날짜 순서대로 이어집니다. */
export type TrendLine = { dates: string[] } | { entries: BoxOfficeEntry[] };

/** 지역별 관객 응답의 한 줄. 기준일과 전국 관객수(10위 밖이면 null)가 먼저 옵니다. */
export type RegionLine = { date: string; nationwide: number | null } | RegionAudience;

/** TMDB 이용자가 쓴 리뷰 */
export interface Review {
  id: string;
  author: string;
  /** 10점 만점. 점수를 매기지 않았으면 null */
  score: number | null;
  /** 서식을 뺀 본문의 앞부분 */
  excerpt: string;
  date: string;
  url: string;
}

/** 한 성별·나이대에서 영화별로 차지한 검색 비중(%). movies와 순서가 같고, 자료가 적으면 null */
export interface InterestShare {
  segment: SegmentId;
  shares: number[] | null;
}

/** 검색 관심도 응답의 한 줄. 비교한 기간과 영화가 먼저 옵니다. */
export type InterestLine =
  | {
      from: string;
      to: string;
      movies: { kobisMovieCd: string; title: string; keywords: string[] }[];
    }
  | InterestShare;

/** 나눠 보내는 응답의 마지막 줄 */
export type StreamEnd = { fetchedAt: string } | { error: string };

export interface KobisMovie {
  kobisMovieCd: string;
  title: string;
  titleEn: string | null;
  titleOriginal: string | null;
  openDate: string | null;
  productionYear: number | null;
  runtimeMinutes: number | null;
  countries: string[];
  directors: { name: string; nameEn: string | null }[];
  rating: string | null;
}

export interface KobisSearchResult {
  kobisMovieCd: string;
  title: string;
  titleEn: string | null;
  openDate: string | null;
  productionYear: number | null;
  countries: string[];
  directors: string[];
}

/** movies는 성인물을 뺀 한 쪽입니다. */
export interface KobisSearchPage {
  total: number;
  /** 성인물을 다 세지 못했으면 true. 이때 total은 성인물을 빼기 전 편수입니다. */
  isTotalWithAdult: boolean;
  /** newest는 최근 개봉순, soonest는 가까운 개봉일순, kobis는 KOBIS가 준 순서 */
  order: "newest" | "soonest" | "kobis";
  /** 포스터가 있는 영화만 남겼으면 on, TMDB가 응답하지 않아 거르지 못했으면 failed */
  posterFilter: "off" | "on" | "failed";
  /** 최근 영화 일부만 다루면 true */
  isCapped: boolean;
  /** 다음 쪽이 시작하는 목록 위치. 끝까지 봤으면 null */
  nextStart: number | null;
  movies: KobisSearchResult[];
}

export interface SearchQuery {
  by: "title" | "director";
  /** 비어 있으면 연도 조건에 맞는 영화를 모두 찾습니다. */
  text: string;
  /**
   * recent는 연도를 고르지 않은 기본값. 검색어가 없으면 오늘까지의 최근 개봉작,
   * 있으면 개봉일이 없는 영화까지 포함한 전체 기간. upcoming은 개봉 예정작
   */
  years: "recent" | "upcoming" | number;
  /** 둘째 쪽부터 지금 쪽까지의 시작 위치. 첫 쪽이면 비어 있습니다. */
  starts: number[];
}

/** 2주차 관객 유지율 계산 결과. percent가 null이면 "집계 불가"입니다. */
export type Retention =
  | { status: "notReady"; readyDate: string | null }
  | { status: "done"; percent: number | null; fetchedAt: string };

/** hidden은 매칭이 확정되지 않은 경우, failed는 TMDB를 불러오지 못한 경우입니다. */
export type TmdbLink =
  | { status: "linked"; movie: Fetched<TmdbMovie> }
  | { status: "hidden" }
  | { status: "failed" };

/** 상세 화면의 TMDB 영역에 필요한 값 */
export type TmdbDetails =
  | {
      status: "linked";
      movie: Fetched<TmdbMovie>;
      /** 첫 영상이 큰 화면에 나옵니다. */
      trailers: Trailer[];
      channel: { name: string; url: string } | null;
      /** 평가한 사람이 적으면 null */
      score: TmdbMovie["score"];
      reviews: Review[];
      reviewTotal: number;
    }
  | Exclude<TmdbLink, { status: "linked" }>;

/** TMDB에 등록된 YouTube 예고편 */
export interface Trailer {
  youtubeId: string;
  name: string;
  /** 배급사 등이 올린 공식 영상으로 TMDB에 표시된 경우 */
  isOfficial: boolean;
}

export interface TmdbMovie {
  tmdbId: number;
  titleKo: string | null;
  titleEn: string | null;
  titleOriginal: string;
  posterPath: string | null;
  /** 한국 극장 개봉일. 재개봉이 있으면 여러 개이며 빠른 순서 */
  koreaReleaseDates: string[];
  releaseYear: number | null;
  runtimeMinutes: number | null;
  countries: string[];
  /** 감독마다 TMDB의 한국어 표시 이름과 원래 이름을 모두 담습니다. */
  directors: string[];
  /** 화면에 사진과 함께 표시하는 감독 */
  directorPeople: TmdbPerson[];
  /** 출연 순서가 앞선 배우 */
  leadActors: TmdbPerson[];
  trailer: Trailer | null;
  officialTrailers: Trailer[];
  /** TMDB 이용자 평점(10점 만점). 평가한 사람이 없으면 null */
  score: { average: number; votes: number } | null;
}

export interface TmdbPerson {
  id: number;
  name: string;
  photoPath: string | null;
}

/** 목록의 영화와 연결된 TMDB 영화. 순위와 관객수는 담지 않습니다. */
export interface MoviePoster {
  kobisMovieCd: string;
  movie: Fetched<TmdbMovie>;
}

export interface PosterList {
  posters: MoviePoster[];
  hasFailure: boolean;
}

/** "실시간 업데이트"로 받는 값. posters는 앱스 스크립트만 TMDB에서 찾아 순위와 따로 줍니다. */
export interface LiveRanking extends Fetched<BoxOfficeEntry[]> {
  posters?: { tmdbId: number; title: string; posterPath: string }[];
}

/** 네이버 뉴스 검색결과. 제목과 요약에는 검색어를 감싼 b 태그와 HTML 문자 표기가 들어 있습니다. */
export interface NewsItem {
  titleHtml: string;
  descriptionHtml: string;
  url: string;
  /** YYYY-MM-DD */
  publishedDate: string;
}

/** hidden은 샘플 모드이거나 네이버 키가 없는 경우입니다. */
export type News =
  | { status: "loaded"; items: NewsItem[]; /** 네이버가 찾은 전체 기사 수 */ total: number }
  | { status: "hidden" }
  | { status: "failed" };

/** 조회 결과에 화면 표시용 기준일과 조회 시각을 함께 담습니다. */
export interface Fetched<T> {
  data: T;
  /** 자료 기준일 YYYY-MM-DD. 기준일이 없는 조회는 null */
  baseDate: string | null;
  /** 조회 시각, ISO 8601 */
  fetchedAt: string;
  source: "kobis" | "tmdb" | "sample";
}
