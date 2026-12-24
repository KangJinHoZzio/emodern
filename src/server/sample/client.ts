import "server-only";
import sample from "@data/sample/movies.json";
import { SEARCH_PAGE_SIZE, SEARCH_START_YEAR } from "@/config/search";
import { SEGMENTS, type SegmentId } from "@/config/interest";
import { REGIONS, type RegionId } from "@/config/regions";
import { addDays, daysBetween, previousDayInKorea, todayInKorea } from "@/lib/dates";
import { isAllYears, isPosterOnly } from "@/lib/search";
import type {
  BoxOfficeEntry,
  Fetched,
  KobisMovie,
  KobisSearchPage,
  News,
  Review,
  SearchQuery,
  TmdbMovie,
  TmdbPerson,
} from "@/types/movie";

/**
 * 가상 데이터(data/sample/movies.json)를 읽습니다. 실제 KOBIS·TMDB 값을 넣지 마세요.
 * 언제 시연해도 화면이 같도록 개봉일은 기준일(어제)에서 거꾸로 계산합니다.
 */
type SampleMovie = (typeof sample.movies)[number];

function fetched<T>(data: T, now: Date, baseDate: string | null = null): Fetched<T> {
  return { data, baseDate, fetchedAt: now.toISOString(), source: "sample" };
}

function findMovie(movieCd: string): SampleMovie | undefined {
  return sample.movies.find((movie) => movie.movieCd === movieCd);
}

function openDateOf(movie: SampleMovie, now: Date): string {
  return addDays(previousDayInKorea(now), -movie.openedDaysBeforeBase);
}

/** 기준일은 boxOffice, 그 전은 dailyAudience를 쓰고, 적어 둔 14일이 지난 날은 기준일에서 거꾸로 늘립니다. */
function audienceOn(movie: SampleMovie, date: string, now: Date): number | null {
  if (!movie.boxOffice) return null;
  const day = daysBetween(openDateOf(movie, now), date);
  const daysLeft = daysBetween(date, previousDayInKorea(now));
  if (day < 0 || daysLeft < 0) return null;
  if (daysLeft === 0) return movie.boxOffice.audience;
  const daily = movie.dailyAudience ?? [];
  if (day < daily.length) return daily[day] ?? null;
  return Math.round(movie.boxOffice.audience * (1 + daysLeft * 0.06));
}

/** @param date YYYY-MM-DD. 없으면 기준일 */
export function getSampleBoxOffice(
  now: Date,
  date = previousDayInKorea(now),
): Fetched<BoxOfficeEntry[]> {
  const entries = sample.movies
    .flatMap((movie) => {
      const audience = audienceOn(movie, date, now);
      if (!movie.boxOffice || audience === null) return [];
      const openDate = openDateOf(movie, now);
      const total = Array.from({ length: daysBetween(openDate, date) + 1 }, (_, index) =>
        audienceOn(movie, addDays(openDate, index), now),
      ).reduce<number>((sum, value) => sum + (value ?? 0), 0);
      return [
        {
          kobisMovieCd: movie.movieCd,
          title: movie.title,
          openDate,
          ...movie.boxOffice,
          audience,
          totalAudience: total,
        },
      ];
    })
    .sort((a, b) => b.audience - a.audience)
    .slice(0, 10)
    .map((entry, index) => ({ rank: index + 1, ...entry }));
  return fetched(entries, now, date);
}

/** 가상의 지역 비중(%) */
const REGION_SHARES: Record<RegionId, number> = {
  seoul: 25,
  gyeonggi: 26,
  gangwon: 2,
  chungbuk: 2.5,
  chungnam: 3.5,
  gyeongbuk: 3.5,
  gyeongnam: 5,
  jeonbuk: 2.5,
  jeonnam: 2,
  jeju: 1,
  busan: 7,
  daegu: 5.5,
  daejeon: 3.5,
  ulsan: 2,
  incheon: 5.5,
  gwangju: 3,
  sejong: 0.5,
};
/** 이보다 적으면 그 지역에서 10위 밖인 것으로 봅니다. */
const SAMPLE_REGION_MINIMUM = 200;

export function getSampleRegionalAudience(movieCd: string, now: Date) {
  const total = getSampleBoxOffice(now).data.find((entry) => entry.kobisMovieCd === movieCd);
  const nationwide = total?.audience ?? 0;
  const counts = REGIONS.map(({ id }) => Math.round((nationwide * REGION_SHARES[id]) / 100));
  // 반올림으로 생긴 차이는 서울에 더해 합계를 전국과 맞춥니다.
  const rest = nationwide - counts.reduce((sum, count) => sum + count, 0);
  return REGIONS.map(({ id }, index) => {
    const audience = (counts[index] ?? 0) + (id === "seoul" ? rest : 0);
    return { id, audience: audience >= SAMPLE_REGION_MINIMUM ? audience : null };
  });
}

export function getSampleKobisMovie(movieCd: string, now: Date): Fetched<KobisMovie> | null {
  const movie = findMovie(movieCd);
  if (!movie) return null;
  const openDate = openDateOf(movie, now);
  return fetched(
    {
      kobisMovieCd: movie.movieCd,
      title: movie.title,
      titleEn: movie.titleEn,
      titleOriginal: movie.titleOriginal,
      openDate,
      productionYear: Number(openDate.slice(0, 4)),
      runtimeMinutes: movie.runtimeMinutes,
      countries: movie.countries,
      directors: movie.directors,
      rating: movie.rating,
    },
    now,
  );
}

function findPerson(name: string): TmdbPerson {
  const index = sample.people.findIndex((person) => person.name === name);
  return { id: index, name, photoPath: sample.people[index]?.photoPath ?? null };
}

/** 연결된 TMDB 영화가 없는 샘플은 null */
/** 영화마다 조금씩 다른 가상 평점 */
function sampleScore({ movieCd }: SampleMovie): NonNullable<TmdbMovie["score"]> {
  const order = Number(movieCd.replace(/\D/g, ""));
  return { average: 6.2 + ((order * 7) % 24) / 10, votes: 120 + ((order * 137) % 900) };
}

export function getSampleTmdbMovie(movieCd: string, now: Date): Fetched<TmdbMovie> | null {
  const movie = findMovie(movieCd);
  if (!movie?.tmdb) return null;
  const openDate = openDateOf(movie, now);
  return fetched(
    {
      tmdbId: movie.tmdb.id,
      titleKo: movie.title,
      titleEn: movie.titleEn,
      titleOriginal: movie.titleOriginal,
      posterPath: movie.tmdb.posterPath,
      koreaReleaseDates: [openDate],
      releaseYear: Number(openDate.slice(0, 4)),
      runtimeMinutes: movie.runtimeMinutes,
      countries: movie.countries,
      directors: movie.directors.map((director) => director.nameEn),
      directorPeople: movie.directors.map((director) => findPerson(director.name)),
      leadActors: movie.tmdb.leads.map(findPerson),
      trailer: null,
      officialTrailers: [],
      score: sampleScore(movie),
    },
    now,
  );
}

function normalize(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

function isInYears(openDate: string, query: SearchQuery, today: string): boolean {
  const year = Number(openDate.slice(0, 4));
  if (isAllYears(query)) return true;
  if (query.years === "upcoming") return openDate > today;
  return query.years === "recent"
    ? year >= SEARCH_START_YEAR && openDate <= today
    : year === query.years;
}

export function searchSampleMovies(query: SearchQuery, now: Date): Fetched<KobisSearchPage> {
  const text = normalize(query.text);
  const matches = sample.movies
    .filter((movie) => {
      const names =
        query.by === "title"
          ? [movie.title, movie.titleEn]
          : movie.directors.flatMap((director) => [director.name, director.nameEn]);
      return names.some((name) => normalize(name).includes(text));
    })
    .map((movie) => ({
      kobisMovieCd: movie.movieCd,
      title: movie.title,
      titleEn: movie.titleEn,
      openDate: openDateOf(movie, now),
      productionYear: Number(openDateOf(movie, now).slice(0, 4)),
      countries: movie.countries,
      directors: movie.directors.map((director) => director.name),
    }))
    .filter((movie) => isInYears(movie.openDate, query, todayInKorea(now)))
    .filter(
      ({ kobisMovieCd }) =>
        !isPosterOnly(query) || getSampleTmdbMovie(kobisMovieCd, now)?.data.posterPath,
    )
    .sort((a, b) => b.openDate.localeCompare(a.openDate));
  if (query.years === "upcoming") matches.reverse();
  const start = query.starts.at(-1) ?? 0;
  const end = start + SEARCH_PAGE_SIZE;
  return fetched(
    {
      total: matches.length,
      isTotalWithAdult: false,
      order: query.years === "upcoming" ? "soonest" : "newest",
      posterFilter: isPosterOnly(query) ? "on" : "off",
      isCapped: false,
      nextStart: end < matches.length ? end : null,
      movies: matches.slice(start, end),
    },
    now,
  );
}

/** 개봉일부터 최대 14일치. 순위 밖인 날은 null */
export function getSampleDailyAudience(movieCd: string): (number | null)[] {
  return findMovie(movieCd)?.dailyAudience ?? [];
}

/** 가상의 검색량. 첫 영화는 젊은 층에서 많이 찾는 것으로 정했습니다. */
export function getSampleInterest(segment: SegmentId, movieCount: number): number[] {
  const order = SEGMENTS.findIndex(({ id }) => id === segment);
  return Array.from({ length: movieCount }, (_, index) =>
    index === 0 ? 100 - (order % 5) * 18 : 12 + ((order * 7 + index * 11) % 25),
  );
}

/** 상세 화면의 뉴스 영역을 보여주기 위한 가상 기사. 실제 기사로 보이지 않게 링크를 넣지 않습니다. */
export function getSampleNews(movieTitle: string, now: Date): News {
  const title = `<b>${movieTitle}</b>`;
  const items = [
    [`[가상 기사] ${title} 제작 뒷이야기`, "촬영 현장을 다룬 가상의 기사 요약입니다."],
    [`[가상 기사] ${title} 감독 인터뷰`, "연출 의도를 묻는 가상의 인터뷰 요약입니다."],
    [`[가상 기사] ${title} 음악 이야기`, "주제곡을 소개하는 가상의 기사 요약입니다."],
  ].map(([titleHtml = "", descriptionHtml = ""], index) => ({
    titleHtml,
    descriptionHtml,
    url: "",
    publishedDate: addDays(todayInKorea(now), -index),
  }));
  return { status: "loaded", items, total: items.length };
}

/** 상세 화면의 예고편 영역을 보여주기 위한 가상 목록. youtubeId는 public/sample/trailers의 그림 이름입니다. */
export function getSampleTrailers(): Pick<TmdbMovie, "trailer" | "officialTrailers"> {
  const [trailer, ...officialTrailers] = [
    "메인 예고편",
    "티저 예고편",
    "캐릭터 영상",
    "제작기 영상",
    "음악 영상",
  ].map((name, index) => ({
    youtubeId: `trailer-${index + 1}`,
    name: `[가상] ${name}`,
    isOfficial: true,
  }));
  return { trailer: trailer ?? null, officialTrailers };
}

/** 관람 만족도를 보여주기 위한 가상 평. 실제 이용자의 글로 보이지 않게 링크를 넣지 않습니다. */
export function getSampleReviews(now: Date): { reviews: Review[]; total: number } {
  const samples: [score: number, excerpt: string][] = [
    [9, "[가상 평] 화면과 음악이 잘 어울려 끝까지 몰입해서 봤습니다."],
    [6, "[가상 평] 볼거리는 많지만 중반이 조금 길게 느껴졌습니다."],
    [8, "[가상 평] 배우들의 호흡이 좋아 가족과 함께 보기에 알맞습니다."],
    [7, "[가상 평] 잔잔한 이야기를 좋아한다면 만족할 만합니다."],
    [4, "[가상 평] 기대한 만큼의 긴장감은 없었습니다."],
    [10, "[가상 평] 여운이 오래 남는 마무리였습니다."],
    [5, "[가상 평] 무난하지만 새로운 점은 적었습니다."],
  ];
  const reviews = samples.map(([score, excerpt], index) => ({
    id: `sample-review-${index + 1}`,
    author: `가상 이용자 ${index + 1}`,
    score,
    excerpt,
    date: addDays(todayInKorea(now), -index),
    url: "",
  }));
  return { reviews, total: reviews.length };
}
