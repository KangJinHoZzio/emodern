import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { NewsTitles } from "@/components/NewsSection";
import { People } from "@/components/People";
import { Poster } from "@/components/Poster";
import { TrailerThumb } from "@/components/TrailerThumb";
import { LOAD_FAILED, UPCOMING_NOTICE } from "@/config/notices";
import type {
  Fetched,
  KobisSearchResult,
  MoviePoster,
  News,
  PosterList,
  TmdbMovie,
} from "@/types/movie";

export const SEARCH_COLUMNS = {
  movie: "영화",
  people: "감독·주연배우",
  news: "관련 기사",
  trailer: "예고편",
} as const;

const EMPTY = <p>정보 없음</p>;

function Cell({
  name,
  children,
}: {
  name: Exclude<keyof typeof SEARCH_COLUMNS, "movie">;
  children: ReactNode;
}) {
  return (
    <div className={`cell-${name}`}>
      <h3>{SEARCH_COLUMNS[name]}</h3>
      <Suspense fallback={<p>불러오는 중</p>}>{children}</Suspense>
    </div>
  );
}

/** 연결된 TMDB 영화를 기다렸다가 칸 하나를 그립니다. */
async function Linked({
  code,
  list,
  children,
}: {
  code: string;
  list: Promise<PosterList>;
  children: (movie: Fetched<TmdbMovie> | null) => ReactNode;
}) {
  const { posters } = await list;
  return children(
    posters.find((poster: MoviePoster) => poster.kobisMovieCd === code)?.movie ?? null,
  );
}

async function NewsCell({ news }: { news: Promise<News> | undefined }) {
  const result = await news;
  if (result?.status === "failed") return <p>{LOAD_FAILED}</p>;
  if (result?.status !== "loaded" || result.items.length === 0) return EMPTY;
  return <NewsTitles items={result.items} total={result.total} />;
}

/** 영화 한 편의 KOBIS, TMDB, 네이버 정보를 한 행에 두되 칸마다 한 출처의 값만 넣습니다. */
export function SearchRow({
  movie,
  today,
  list,
  news,
}: {
  movie: KobisSearchResult;
  today: string;
  list: Promise<PosterList>;
  news: Promise<News> | undefined;
}) {
  const { kobisMovieCd: code, title, openDate } = movie;
  const link = { code, list };
  return (
    <li>
      <div className="cell-movie">
        <Suspense fallback={<Poster movie={null} width={64} isDecorative />}>
          <Linked {...link}>
            {(tmdb) => <Poster movie={tmdb} width={64} isDecorative />}
          </Linked>
        </Suspense>
        <div>
          <Link href={`/movies/${code}`} className="movie-link">
            {title}
          </Link>
          {openDate !== null && openDate > today && (
            <span className="badge">{UPCOMING_NOTICE}</span>
          )}
          <p>
            개봉일 {openDate ?? "정보 없음"} · 국가 {movie.countries.join(", ") || "정보 없음"} ·
            감독 {movie.directors.join(", ") || "정보 없음"}
          </p>
        </div>
      </div>
      <Cell name="people">
        <Linked {...link}>
          {(tmdb) => {
            if (!tmdb) return EMPTY;
            const { directorPeople, leadActors } = tmdb.data;
            if (directorPeople.length + leadActors.length === 0) return EMPTY;
            const isSample = tmdb.source === "sample";
            return (
              <div className="row-people">
                <People title="감독" people={directorPeople} isSample={isSample} />
                <People title="주연배우" people={leadActors} isSample={isSample} />
              </div>
            );
          }}
        </Linked>
      </Cell>
      <Cell name="news">
        <NewsCell news={news} />
      </Cell>
      <Cell name="trailer">
        <Linked {...link}>
          {(tmdb) => {
            const trailer = tmdb?.data.trailer;
            if (!trailer) return EMPTY;
            return (
              <>
                <TrailerThumb trailer={trailer} title={title} />
                <p>{trailer.isOfficial ? "공식 예고편" : "예고편"} · YouTube</p>
              </>
            );
          }}
        </Linked>
      </Cell>
    </li>
  );
}
