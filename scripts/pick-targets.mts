/**
 * 매칭을 검증할 영화 100편을 고릅니다. 영화코드만 data/validation/targets.json에 기록하고
 * 제목 등 KOBIS 응답은 저장하지 않습니다. KOBIS를 약 50회 호출합니다.
 *
 * - korean, foreign: 최근 3년의 여러 날짜에서 한국영화와 외화 일별 순위를 돌아가며 뽑음
 * - special: 재개봉 7편, 동명 7편, 애니메이션 6편
 */
import { mkdir, writeFile } from "node:fs/promises";
import { addDays, previousDayInKorea } from "@/lib/dates";
import { requireEnv } from "@/server/env";
import { fetchJson } from "@/server/http/fetch-json";
import { countKobisCall, toKobisError } from "@/server/kobis/call-limit";

interface ListedMovie {
  movieCd: string;
  movieNm: string;
  openDt: string;
  prdtYear: string;
  typeNm: string;
  genreAlt: string;
}

const GROUP_SIZE = 40;
const DATE_COUNT = 14;
const DAYS_BETWEEN_DATES = 75;
/** 같은 제목의 다른 영화가 있는 것으로 알려진 제목 */
const SHARED_TITLES = [
  "괴물",
  "올드보이",
  "리틀 포레스트",
  "인어공주",
  "미녀와 야수",
  "리멤버",
  "소울메이트",
];

async function kobis<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, "https://www.kobis.or.kr/kobisopenapi/webservice/rest/");
  url.search = new URLSearchParams({ ...params, key: requireEnv("KOBIS_API_KEY") }).toString();
  const body = await fetchJson<T & { faultInfo?: { errorCode?: string } }>(
    "KOBIS",
    url,
    { cache: "no-store" },
    countKobisCall,
  );
  if (body.faultInfo) throw toKobisError(body.faultInfo.errorCode);
  return body;
}

async function rankedCodes(date: string, nation: "K" | "F"): Promise<string[]> {
  const body = await kobis<{ boxOfficeResult: { dailyBoxOfficeList: { movieCd: string }[] } }>(
    "boxoffice/searchDailyBoxOfficeList.json",
    { targetDt: date.replaceAll("-", ""), repNationCd: nation },
  );
  return body.boxOfficeResult.dailyBoxOfficeList.map((movie) => movie.movieCd);
}

async function listMovies(params: Record<string, string>): Promise<ListedMovie[]> {
  const body = await kobis<{ movieListResult: { movieList: ListedMovie[] } }>(
    "movie/searchMovieList.json",
    { itemPerPage: "100", ...params },
  );
  return body.movieListResult.movieList.filter(
    (movie) => movie.typeNm === "장편" && movie.openDt && !movie.genreAlt.includes("성인물"),
  );
}

const used = new Set<string>();

function take(codes: string[], count: number): string[] {
  const picked = [...new Set(codes)].filter((code) => !used.has(code)).slice(0, count);
  picked.forEach((code) => used.add(code));
  return picked;
}

/** 목록에서 고르게 떨어진 영화를 뽑아 한 시기에 몰리지 않게 합니다. */
function spread(movies: ListedMovie[], count: number): string[] {
  const step = Math.max(1, Math.floor(movies.length / count));
  const spaced = movies.filter((_, index) => index % step === 0);
  return [...spaced, ...movies].map((movie) => movie.movieCd);
}

/** 날짜마다 1위부터 번갈아 뽑아 흥행작과 하위권을 섞습니다. */
async function pickRanked(dates: string[], nation: "K" | "F"): Promise<string[]> {
  const lists: string[][] = [];
  for (const date of dates) lists.push(await rankedCodes(date, nation));
  const byRank = Array.from({ length: 10 }, (_, rank) =>
    lists.flatMap((list) => list.slice(rank, rank + 1)),
  );
  return take(byRank.flat(), GROUP_SIZE);
}

const yesterday = previousDayInKorea(new Date());
const dates = Array.from({ length: DATE_COUNT }, (_, index) =>
  addDays(yesterday, -index * DAYS_BETWEEN_DATES),
);
const thisYear = Number(yesterday.slice(0, 4));

const korean = await pickRanked(dates, "K");
const foreign = await pickRanked(dates, "F");

const shared: string[] = [];
for (const title of SHARED_TITLES) {
  const same = (await listMovies({ movieNm: title })).filter((movie) => movie.movieNm === title);
  if (same.length >= 2) shared.push(...same.slice(0, 2).map((movie) => movie.movieCd));
}
const rereleased = await listMovies({
  openStartDt: String(thisYear - 3),
  openEndDt: String(thisYear),
  prdtEndYear: String(thisYear - 12),
});
const animated = (
  await Promise.all(
    [1, 2, 3].map((ago) =>
      listMovies({ openStartDt: String(thisYear - ago), openEndDt: String(thisYear - ago) }),
    ),
  )
)
  .flat()
  .filter((movie) => movie.genreAlt.includes("애니메이션"));
const special = [
  ...take(spread(rereleased, 7), 7),
  ...take(shared, 7),
  ...take(spread(animated, 6), 6),
];

const targets = { korean, foreign, special };
const counts = Object.entries(targets).map(([group, codes]) => `${group} ${codes.length}편`);
console.log(counts.join(", "));
if (used.size === 100) {
  await mkdir("data/validation", { recursive: true });
  await writeFile("data/validation/targets.json", `${JSON.stringify(targets, null, 2)}\n`);
} else {
  console.error(`100편이 아니라 ${used.size}편이어서 기록하지 않았습니다.`);
  process.exitCode = 1;
}
