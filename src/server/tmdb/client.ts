import "server-only";
import { TMDB_CACHE_SECONDS } from "@/config/api";
import { countryNameFromIso } from "@/lib/countries";
import { requireEnv } from "@/server/env";
import { fetchJson } from "@/server/http/fetch-json";
import { toExcerpt } from "@/lib/reviews";
import { pickOfficialTrailers, pickTrailer, type TmdbVideo } from "@/server/tmdb/trailer";
import type { Fetched, Review, TmdbMovie, TmdbPerson } from "@/types/movie";

const BASE_URL = "https://api.themoviedb.org/3/";
/** 제한 상영과 일반 극장 개봉. 시사회, 온라인 공개, TV 방영은 뺍니다. */
const THEATRICAL_TYPES = [2, 3];
const MAX_LEAD_ACTORS = 4;

interface PersonResponse {
  id: number;
  name: string;
  original_name: string;
  profile_path: string | null;
}

interface SearchResponse {
  results: { id: number }[];
}

interface MovieResponse {
  id: number;
  title: string;
  original_title: string;
  original_language: string;
  poster_path: string | null;
  release_date: string;
  runtime: number | null;
  production_countries: { iso_3166_1: string }[];
  credits: {
    crew: (PersonResponse & { job: string })[];
    cast: (PersonResponse & { order: number })[];
  };
  release_dates: {
    results: { iso_3166_1: string; release_dates: { release_date: string; type: number }[] }[];
  };
  translations: {
    translations: { iso_639_1: string; iso_3166_1: string; data: { title?: string } }[];
  };
  videos: { results: TmdbVideo[] };
  vote_average: number;
  vote_count: number;
}

interface ReviewsResponse {
  results: {
    id: string;
    author: string;
    author_details: { rating: number | null };
    content: string;
    created_at: string;
    url: string;
  }[];
  total_results: number;
}

async function request<T>(
  path: string,
  params: Record<string, string>,
  cache: RequestInit,
): Promise<T> {
  const url = new URL(path, BASE_URL);
  url.search = new URLSearchParams({ language: "ko-KR", ...params }).toString();
  return fetchJson<T>("TMDB", url, {
    ...cache,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${requireEnv("TMDB_READ_ACCESS_TOKEN")}`,
    },
  });
}

function englishTitle(movie: MovieResponse): string | null {
  if (movie.original_language === "en") return movie.original_title;
  const english = movie.translations.translations.filter(
    (translation) => translation.iso_639_1 === "en" && translation.data.title,
  );
  const preferred = english.find((translation) => translation.iso_3166_1 === "US") ?? english[0];
  return preferred?.data.title ?? null;
}

function toPerson({ id, name, profile_path }: PersonResponse): TmdbPerson {
  return { id, name, photoPath: profile_path };
}

/** TMDB ID로만 조회하고 24시간 캐시합니다. */
export async function getTmdbMovie(tmdbId: number): Promise<Fetched<TmdbMovie>> {
  const movie = await request<MovieResponse>(
    `movie/${tmdbId}`,
    {
      append_to_response: "credits,release_dates,translations,videos",
      include_video_language: "ko,en",
    },
    { next: { revalidate: TMDB_CACHE_SECONDS } },
  );
  const directors = movie.credits.crew.filter((person) => person.job === "Director");
  const korea = movie.release_dates.results.find((result) => result.iso_3166_1 === "KR");
  return {
    data: {
      tmdbId: movie.id,
      titleKo: movie.title || null,
      titleEn: englishTitle(movie),
      titleOriginal: movie.original_title,
      posterPath: movie.poster_path,
      koreaReleaseDates: (korea?.release_dates ?? [])
        .filter((release) => THEATRICAL_TYPES.includes(release.type))
        .map((release) => release.release_date.slice(0, 10))
        .sort(),
      releaseYear: Number(movie.release_date?.slice(0, 4)) || null,
      runtimeMinutes: movie.runtime || null,
      countries: movie.production_countries.map((country) => countryNameFromIso(country.iso_3166_1)),
      directors: directors.flatMap((person) => [...new Set([person.name, person.original_name])]),
      directorPeople: directors.map(toPerson),
      leadActors: [...movie.credits.cast]
        .sort((a, b) => a.order - b.order)
        .slice(0, MAX_LEAD_ACTORS)
        .map(toPerson),
      trailer: pickTrailer(movie.videos.results),
      officialTrailers: pickOfficialTrailers(movie.videos.results),
      score:
        movie.vote_count > 0 ? { average: movie.vote_average, votes: movie.vote_count } : null,
    },
    baseDate: null,
    fetchedAt: new Date().toISOString(),
    source: "tmdb",
  };
}

/** 최근 리뷰부터 최대 20건. 대부분 영어라 언어를 가리지 않고 받습니다. */
export async function getTmdbReviews(
  tmdbId: number,
): Promise<{ reviews: Review[]; total: number }> {
  const body = await request<ReviewsResponse>(
    `movie/${tmdbId}/reviews`,
    { language: "en-US" },
    { next: { revalidate: TMDB_CACHE_SECONDS } },
  );
  const reviews = body.results
    .map((review) => ({
      id: review.id,
      author: review.author,
      score: review.author_details.rating,
      excerpt: toExcerpt(review.content),
      date: review.created_at.slice(0, 10),
      url: `https://www.themoviedb.org/review/${encodeURIComponent(review.id)}`,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
  return { reviews, total: body.total_results };
}

/**
 * 제목으로 후보 ID를 찾습니다. 검색어가 KOBIS에서 온 제목이라 캐시에 남지 않도록
 * 이 요청만 저장하지 않습니다.
 */
export async function searchTmdbIds(title: string): Promise<number[]> {
  const body = await request<SearchResponse>(
    "search/movie",
    { query: title, include_adult: "false" },
    { cache: "no-store" },
  );
  return body.results.map((movie) => movie.id);
}
