import "server-only";
import {
  ADULT_GENRE,
  KOBIS_LIST_SIZE,
  SEARCH_START_YEAR,
  SUSPECT_GENRES,
  UNCUT_TITLE,
} from "@/config/search";
import { todayInKorea } from "@/lib/dates";
import { isAllYears } from "@/lib/search";
import { requireEnv } from "@/server/env";
import { ApiError, fetchJson } from "@/server/http/fetch-json";
import { countKobisCall, toKobisError } from "@/server/kobis/call-limit";
import type {
  BoxOfficeEntry,
  Fetched,
  KobisMovie,
  KobisSearchResult,
  SearchQuery,
} from "@/types/movie";

/**
 * KOBIS 오픈API 호출. 약관상 저장 금지이므로 모든 요청은 cache: "no-store"로 보내고
 * 응답을 파일, DB, 메모리에 보관하지 않습니다.
 */
const BASE_URL = "https://www.kobis.or.kr/kobisopenapi/webservice/rest/";
const MOVIE_CODE = /^[0-9A-Z]{8}$/i;

interface Fault {
  faultInfo?: { errorCode?: string };
}

interface BoxOfficeResponse {
  boxOfficeResult?: {
    dailyBoxOfficeList?: {
      rank: string;
      movieCd: string;
      movieNm: string;
      openDt: string;
      audiCnt: string;
      audiAcc?: string;
      scrnCnt: string;
      showCnt: string;
    }[];
  };
}

interface MovieInfoResponse {
  movieInfoResult?: {
    movieInfo?: {
      movieCd?: string;
      movieNm: string;
      movieNmEn?: string;
      movieNmOg?: string;
      prdtYear?: string;
      showTm?: string;
      openDt?: string;
      nations?: { nationNm: string }[];
      directors?: { peopleNm: string; peopleNmEn?: string }[];
      actors?: { peopleNm: string; cast?: string }[];
      audits?: { watchGradeNm?: string }[];
    };
  };
}

interface ListedMovie {
  movieCd: string;
  movieNm: string;
  movieNmEn?: string;
  prdtYear?: string;
  openDt?: string;
  nationAlt?: string;
  genreAlt?: string;
  repGenreNm?: string;
  directors?: { peopleNm: string }[];
}

interface MovieListResponse {
  movieListResult?: { totCnt: number | string; movieList: ListedMovie[] };
}

async function request<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, BASE_URL);
  url.search = new URLSearchParams({ ...params, key: requireEnv("KOBIS_API_KEY") }).toString();
  const body = await fetchJson<T & Fault>("KOBIS", url, { cache: "no-store" }, countKobisCall);
  // KOBIS는 키 오류 등도 HTTP 200으로 돌려줍니다.
  if (body.faultInfo) throw toKobisError(body.faultInfo.errorCode);
  return body;
}

function fetched<T>(data: T, baseDate: string | null = null): Fetched<T> {
  return { data, baseDate, fetchedAt: new Date().toISOString(), source: "kobis" };
}

/** "20261223"과 "2026-12-23"을 모두 YYYY-MM-DD로 맞춥니다. 날짜가 없으면 null */
function toDate(value: string | undefined): string | null {
  const digits = value?.replace(/\D/g, "") ?? "";
  if (digits.length !== 8) return null;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function toText(value: string | undefined): string | null {
  return value?.trim() || null;
}

function toPositiveNumber(value: string | undefined): number | null {
  const number = Number(value);
  return number > 0 ? number : null;
}

/**
 * @param date YYYY-MM-DD
 * @param areaCode 상영지역 코드. 없으면 전국
 */
export async function getDailyBoxOffice(
  date: string,
  areaCode?: string,
): Promise<Fetched<BoxOfficeEntry[]>> {
  const body = await request<BoxOfficeResponse>("boxoffice/searchDailyBoxOfficeList.json", {
    targetDt: date.replaceAll("-", ""),
    ...(areaCode && { wideAreaCd: areaCode }),
  });
  const list = body.boxOfficeResult?.dailyBoxOfficeList;
  if (!list) throw new ApiError("KOBIS", "예상과 다른 응답", false);
  return fetched(
    list.map((entry) => ({
      rank: Number(entry.rank),
      kobisMovieCd: entry.movieCd,
      title: entry.movieNm,
      openDate: toDate(entry.openDt),
      audience: Number(entry.audiCnt),
      totalAudience: toPositiveNumber(entry.audiAcc),
      screens: Number(entry.scrnCnt),
      showings: Number(entry.showCnt),
    })),
    date,
  );
}

/** 없는 영화코드면 null */
export async function getKobisMovie(kobisMovieCd: string): Promise<Fetched<KobisMovie> | null> {
  if (!MOVIE_CODE.test(kobisMovieCd)) return null;
  const body = await request<MovieInfoResponse>("movie/searchMovieInfo.json", {
    movieCd: kobisMovieCd,
  });
  if (!body.movieInfoResult) throw new ApiError("KOBIS", "예상과 다른 응답", false);
  const movie = body.movieInfoResult.movieInfo;
  if (!movie?.movieCd) return null;
  return fetched({
    kobisMovieCd: movie.movieCd,
    title: movie.movieNm,
    titleEn: toText(movie.movieNmEn),
    titleOriginal: toText(movie.movieNmOg),
    openDate: toDate(movie.openDt),
    productionYear: toPositiveNumber(movie.prdtYear),
    runtimeMinutes: toPositiveNumber(movie.showTm),
    countries: (movie.nations ?? []).map((nation) => nation.nationNm),
    directors: (movie.directors ?? []).map((director) => ({
      name: director.peopleNm,
      nameEn: toText(director.peopleNmEn),
    })),
    rating: toText(movie.audits?.[0]?.watchGradeNm),
  });
}

/** 성인물인지 확인할 때만 쓰는 관람등급과 배역 유무. 없는 영화코드면 null */
export async function getKobisAudit(
  kobisMovieCd: string,
): Promise<{ ratings: string[]; hasRoles: boolean } | null> {
  const body = await request<MovieInfoResponse>("movie/searchMovieInfo.json", {
    movieCd: kobisMovieCd,
  });
  const movie = body.movieInfoResult?.movieInfo;
  if (!movie?.movieCd) return null;
  return {
    ratings: (movie.audits ?? []).flatMap(({ watchGradeNm }) => watchGradeNm || []),
    hasRoles: (movie.actors ?? []).some(({ cast }) => cast?.trim()),
  };
}

function openYearParams(query: SearchQuery): Record<string, string> {
  if (isAllYears(query)) return {};
  const { years } = query;
  if (years === "upcoming") return { openStartDt: todayInKorea(new Date()).slice(0, 4) };
  if (years === "recent") return { openStartDt: String(SEARCH_START_YEAR) };
  return { openStartDt: String(years), openEndDt: String(years) };
}

function hasGenre({ genreAlt, repGenreNm }: ListedMovie, name: string): boolean {
  return [genreAlt, repGenreNm].some((genre) => genre?.includes(name));
}

/** 장르는 성인물이 아니지만 관람등급과 배역을 확인해야 하는 영화 */
function isSuspect(movie: ListedMovie): boolean {
  if (movie.movieNm.includes(UNCUT_TITLE)) return true;
  if (!movie.genreAlt && !movie.repGenreNm) return true;
  return SUSPECT_GENRES.some((name) => hasGenre(movie, name));
}

function toSearchResult(movie: ListedMovie): KobisSearchResult {
  return {
    kobisMovieCd: movie.movieCd,
    title: movie.movieNm,
    titleEn: toText(movie.movieNmEn),
    openDate: toDate(movie.openDt),
    productionYear: toPositiveNumber(movie.prdtYear),
    countries: (movie.nationAlt ?? "").split(",").filter(Boolean),
    directors: (movie.directors ?? []).map((director) => director.peopleNm),
  };
}

/** 장르만으로 성인물인지(adult), 더 확인해야 하는지(suspect), 일반 영화인지(clear) */
export interface SearchRow {
  kind: "adult" | "suspect" | "clear";
  movie: KobisSearchResult;
}

export interface SearchPart {
  total: number;
  rows: SearchRow[];
}

/**
 * 조건에 맞는 목록을 KOBIS_LIST_SIZE편씩 나눈 것 중 part번째(1부터).
 * 성인물도 들어 있으므로 화면에는 이를 뺀 scanSearch를 쓰세요.
 */
export async function getKobisSearchPart(
  query: SearchQuery,
  part: number,
): Promise<SearchPart> {
  const { movieListResult: result } = await request<MovieListResponse>(
    "movie/searchMovieList.json",
    {
      ...(query.text && { [query.by === "director" ? "directorNm" : "movieNm"]: query.text }),
      ...openYearParams(query),
      curPage: String(part),
      itemPerPage: String(KOBIS_LIST_SIZE),
    },
  );
  if (!result) throw new ApiError("KOBIS", "예상과 다른 응답", false);
  return {
    total: Number(result.totCnt),
    rows: result.movieList.map((movie) => ({
      kind: hasGenre(movie, ADULT_GENRE) ? "adult" : isSuspect(movie) ? "suspect" : "clear",
      movie: toSearchResult(movie),
    })),
  };
}

/**
 * dates 각 날짜의 관객수. 일별 순위 10편 밖인 날은 null
 * 날짜마다 KOBIS를 한 번씩 부릅니다.
 */
export async function getDailyAudience(
  kobisMovieCd: string,
  dates: string[],
): Promise<(number | null)[]> {
  return Promise.all(
    dates.map(async (date) => {
      const { data } = await getDailyBoxOffice(date);
      return data.find((entry) => entry.kobisMovieCd === kobisMovieCd)?.audience ?? null;
    }),
  );
}
