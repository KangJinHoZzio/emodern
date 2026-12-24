import "server-only";
import { addDays, isRetentionReady, previousDayInKorea, retentionReadyDate } from "@/lib/dates";
import { KOBIS_BATCH_SIZE, NEWS_COUNT, NEWS_LANES, POSTER_BATCH_SIZE } from "@/config/api";
import { REGIONS } from "@/config/regions";
import { RETENTION_WEEKS } from "@/config/metrics";
import { INTEREST_DAYS, INTEREST_LANES, INTEREST_MOVIES, SEGMENTS } from "@/config/interest";
import { mapInOrder } from "@/lib/batches";
import { searchKeywords, toShares } from "@/lib/interest";
import { secondWeekRetention } from "@/lib/metrics";
import { trendDates } from "@/lib/trend";
import { getDataMode, hasNaverKeys } from "@/server/env";
import {
  getDailyAudience,
  getDailyBoxOffice,
  getKobisMovie,
} from "@/server/kobis/client";
import {
  findLinkedTmdbMovie,
  findLinkedTmdbMovieByCode,
  findLinkedTmdbMovieFromSearch,
} from "@/server/link-movie";
import { searchNews } from "@/server/naver/client";
import { getSearchRatios } from "@/server/naver/trend";
import { getTmdbReviews } from "@/server/tmdb/client";
import { scanSearch } from "@/server/search-scan";
import {
  getSampleBoxOffice,
  getSampleDailyAudience,
  getSampleKobisMovie,
  getSampleInterest,
  getSampleRegionalAudience,
  getSampleReviews,
  getSampleTmdbMovie,
  searchSampleMovies,
} from "@/server/sample/client";
import type {
  BoxOfficeEntry,
  Fetched,
  KobisMovie,
  KobisSearchPage,
  KobisSearchResult,
  MoviePoster,
  News,
  PosterList,
  InterestLine,
  RegionLine,
  Review,
  Retention,
  SearchQuery,
  TmdbLink,
  TmdbMovie,
  TrendLine,
} from "@/types/movie";

/** 화면이 부르는 유일한 입구. DATA_MODE에 따라 샘플 또는 실제 API를 고릅니다. */

export async function loadBoxOffice(): Promise<Fetched<BoxOfficeEntry[]>> {
  const now = new Date();
  if (getDataMode() === "sample") return getSampleBoxOffice(now);
  return getDailyBoxOffice(previousDayInKorea(now));
}

/**
 * 목록에 있는 영화의 포스터를 목록 순서대로 줍니다. 연결되지 않은 영화는 뺍니다.
 * 일부만 실패하면 나머지를 표시합니다.
 */
async function loadPosters<T extends { kobisMovieCd: string }>(
  entries: T[],
  findLive: (entry: T) => Promise<Fetched<TmdbMovie> | null>,
): Promise<PosterList> {
  const find =
    getDataMode() === "sample"
      ? async (entry: T) => getSampleTmdbMovie(entry.kobisMovieCd, new Date())
      : findLive;
  const posters: MoviePoster[] = [];
  let hasFailure = false;
  for (let start = 0; start < entries.length; start += POSTER_BATCH_SIZE) {
    await Promise.all(
      entries.slice(start, start + POSTER_BATCH_SIZE).map(async (entry) => {
        try {
          const movie = await find(entry);
          if (movie) posters.push({ kobisMovieCd: entry.kobisMovieCd, movie });
        } catch (error) {
          hasFailure = true;
          console.error(
            "포스터 불러오기 실패:",
            error instanceof Error ? error.message : "알 수 없음",
          );
        }
      }),
    );
  }
  const codes = entries.map((entry) => entry.kobisMovieCd);
  posters.sort((a, b) => codes.indexOf(a.kobisMovieCd) - codes.indexOf(b.kobisMovieCd));
  return { posters, hasFailure };
}

/** 순위로 읽히지 않도록 제목순으로 정렬합니다. */
export async function loadBoxOfficePosters(entries: BoxOfficeEntry[]): Promise<PosterList> {
  const list = await loadPosters(entries, ({ kobisMovieCd }) =>
    findLinkedTmdbMovieByCode(kobisMovieCd),
  );
  const titleOf = ({ movie }: MoviePoster) => movie.data.titleKo ?? movie.data.titleOriginal;
  list.posters.sort((a, b) => titleOf(a).localeCompare(titleOf(b), "ko"));
  return list;
}

export async function loadSearchPosters(movies: KobisSearchResult[]): Promise<PosterList> {
  return loadPosters(movies, findLinkedTmdbMovieFromSearch);
}

/** 없는 영화코드면 null */
export async function loadKobisMovie(kobisMovieCd: string): Promise<Fetched<KobisMovie> | null> {
  if (getDataMode() === "sample") return getSampleKobisMovie(kobisMovieCd, new Date());
  return getKobisMovie(kobisMovieCd);
}

/** TMDB 장애가 KOBIS 영역까지 막지 않도록 오류를 던지지 않고 상태로 알립니다. */
export async function loadTmdbLink(movie: KobisMovie): Promise<TmdbLink> {
  try {
    const linked =
      getDataMode() === "sample"
        ? getSampleTmdbMovie(movie.kobisMovieCd, new Date())
        : await findLinkedTmdbMovie(movie);
    return linked ? { status: "linked", movie: linked } : { status: "hidden" };
  } catch (error) {
    console.error("TMDB 영역 불러오기 실패:", error instanceof Error ? error.message : "알 수 없음");
    return { status: "failed" };
  }
}

/** 뉴스가 실패해도 다른 영역은 그대로 보이도록 상태로 알립니다. */
export async function loadNews(movieTitle: string, count = NEWS_COUNT): Promise<News> {
  if (getDataMode() === "sample" || !hasNaverKeys()) return { status: "hidden" };
  try {
    return { status: "loaded", ...(await searchNews(`${movieTitle} 영화`, count)) };
  } catch (error) {
    console.error("뉴스 불러오기 실패:", error instanceof Error ? error.message : "알 수 없음");
    return { status: "failed" };
  }
}

/**
 * 영화코드별 뉴스. 네이버에 요청이 몰리지 않게 몇 줄로 나눠 차례로 부릅니다.
 * 먼저 온 행부터 보여줄 수 있도록 기다리지 않고 약속을 돌려줍니다.
 */
export function loadNewsByMovie(
  movies: KobisSearchResult[],
  count: number,
): Map<string, Promise<News>> {
  const lanes: Promise<unknown>[] = Array.from({ length: NEWS_LANES }, () => Promise.resolve());
  return new Map(
    movies.map(({ kobisMovieCd, title }, index) => {
      const lane = index % NEWS_LANES;
      const news = (lanes[lane] ?? Promise.resolve()).then(() => loadNews(title, count));
      lanes[lane] = news;
      return [kobisMovieCd, news];
    }),
  );
}

export async function loadSearch(query: SearchQuery): Promise<Fetched<KobisSearchPage>> {
  if (getDataMode() === "sample") return searchSampleMovies(query, new Date());
  return scanSearch(query);
}

/** 1주차에 이미 빠진 날이 있으면 결과가 정해지므로 2주차는 조회하지 않습니다. */
async function loadDailyAudience(
  kobisMovieCd: string,
  openDate: string,
): Promise<(number | null)[]> {
  if (getDataMode() === "sample") return getSampleDailyAudience(kobisMovieCd);
  const { first, second } = RETENTION_WEEKS;
  const dates = Array.from({ length: second.toDay }, (_, index) => addDays(openDate, index));
  const firstWeek = await getDailyAudience(kobisMovieCd, dates.slice(0, first.toDay));
  if (firstWeek.includes(null)) return firstWeek;
  return [...firstWeek, ...(await getDailyAudience(kobisMovieCd, dates.slice(first.toDay)))];
}

/**
 * KOBIS를 일별 순위 조회에만 최대 14회 호출하므로 이용자가 버튼을 누를 때만 부릅니다.
 * 없는 영화코드면 null
 */
export async function loadRetention(kobisMovieCd: string): Promise<Retention | null> {
  const movie = await loadKobisMovie(kobisMovieCd);
  if (!movie) return null;

  const now = new Date();
  const { openDate } = movie.data;
  if (!openDate || !isRetentionReady(openDate, now)) {
    return { status: "notReady", readyDate: openDate && retentionReadyDate(openDate) };
  }
  const dailyAudience = await loadDailyAudience(kobisMovieCd, openDate);
  return {
    status: "done",
    percent: secondWeekRetention(dailyAudience),
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * 기준일이 있는 달의 일별 순위. KOBIS를 날짜마다 한 번씩(최대 31회) 부르고 받는 대로 내보냅니다.
 * 받는 쪽이 멈추면 아직 보내지 않은 요청은 보내지 않습니다.
 */
export async function* streamTrend(): AsyncGenerator<TrendLine> {
  const now = new Date();
  const dates = trendDates(previousDayInKorea(now));
  yield { dates };
  yield* mapInOrder(dates, KOBIS_BATCH_SIZE, async (date) => {
    const { data } =
      getDataMode() === "sample" ? getSampleBoxOffice(now, date) : await getDailyBoxOffice(date);
    return { entries: data };
  });
}

/** 어제의 전국과 지역별 관객수. KOBIS를 18회 부르고 받는 대로 내보냅니다. */
export async function* streamRegions(kobisMovieCd: string): AsyncGenerator<RegionLine> {
  const now = new Date();
  const date = previousDayInKorea(now);
  const isSample = getDataMode() === "sample";
  const audienceIn = async (areaCode?: string) => {
    const { data } = isSample ? getSampleBoxOffice(now) : await getDailyBoxOffice(date, areaCode);
    return data.find((entry) => entry.kobisMovieCd === kobisMovieCd)?.audience ?? null;
  };
  yield { date, nationwide: await audienceIn() };
  if (isSample) {
    yield* getSampleRegionalAudience(kobisMovieCd, now);
    return;
  }
  yield* mapInOrder(REGIONS, KOBIS_BATCH_SIZE, async ({ id, areaCode }) => ({
    id,
    audience: await audienceIn(areaCode),
  }));
}

/** 리뷰를 받지 못해도 나머지 화면은 보여주도록 빈 목록을 돌려줍니다. */
export async function loadReviews(tmdbId: number): Promise<{ reviews: Review[]; total: number }> {
  if (getDataMode() === "sample") return getSampleReviews(new Date());
  try {
    return await getTmdbReviews(tmdbId);
  } catch (error) {
    console.error("리뷰 조회 실패:", error instanceof Error ? error.message : "알 수 없는 오류");
    return { reviews: [], total: 0 };
  }
}

/**
 * 성별·나이대마다 박스오피스 상위 영화 가운데 이 영화의 검색 비중을 받는 대로 내보냅니다.
 * KOBIS를 1~2회, 네이버를 10회 부릅니다.
 */
export async function* streamInterest(kobisMovieCd: string): AsyncGenerator<InterestLine> {
  const now = new Date();
  const to = previousDayInKorea(now);
  const isSample = getDataMode() === "sample";
  const { data: ranking } = isSample ? getSampleBoxOffice(now) : await getDailyBoxOffice(to);
  const rivals = ranking.filter((entry) => entry.kobisMovieCd !== kobisMovieCd);
  const title =
    ranking.find((entry) => entry.kobisMovieCd === kobisMovieCd)?.title ??
    (await loadKobisMovie(kobisMovieCd))?.data.title;
  if (!title) throw new Error("없는 영화코드");
  const movies = [{ kobisMovieCd, title }, ...rivals.slice(0, INTEREST_MOVIES - 1)].map((movie) => ({
    kobisMovieCd: movie.kobisMovieCd,
    title: movie.title,
    keywords: searchKeywords(movie.title),
  }));
  const from = addDays(to, 1 - INTEREST_DAYS);
  yield { from, to, movies };
  yield* mapInOrder(SEGMENTS, INTEREST_LANES, async ({ id, gender, ages }) => {
    const ratios = isSample
      ? getSampleInterest(id, movies.length)
      : await getSearchRatios(
          movies.map(({ keywords }) => keywords),
          { from, to, gender, ages },
        );
    return { segment: id, shares: toShares(ratios) };
  });
}
