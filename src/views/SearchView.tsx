import Link from "next/link";
import { Suspense, use } from "react";
import { Pager } from "@/components/Pager";
import { PosterStrip, PosterStripSkeleton } from "@/components/PosterStrip";
import { SearchForm } from "@/components/SearchForm";
import { SEARCH_COLUMNS, SearchRow } from "@/components/SearchRow";
import { Skeleton } from "@/components/Skeleton";
import { SourceSection } from "@/components/SourceSection";
import { TmdbLogo } from "@/components/TmdbLogo";
import { ADULT_NOTICE, POSTER_CHECK_FAILED_NOTICE, POSTER_ONLY_NOTICE } from "@/config/notices";
import { formatBasis, todayInKorea } from "@/lib/dates";
import { describeResults, searchHref } from "@/lib/search";
import type { Fetched, KobisSearchPage, News, PosterList, SearchQuery } from "@/types/movie";

const POSTER_TITLE = "검색 결과 포스터";

export interface SearchData {
  query: SearchQuery;
  results: Promise<{
    page: Fetched<KobisSearchPage>;
    /** 영화코드별 기사 */
    news: Map<string, Promise<News>>;
  }>;
  list: Promise<PosterList>;
}

function SearchResults({ query, results, list }: SearchData) {
  const { page, news } = use(results);
  const { data, baseDate, fetchedAt, source } = page;
  const isSample = source === "sample";
  const today = todayInKorea(new Date(fetchedAt));
  const isPastEnd = data.total > 0 && (query.starts.at(-1) ?? 0) >= data.total;
  return (
    <SourceSection source="kobis" title="검색 결과" isSample={isSample}>
      <p>
        {query.text && `‘${query.text}’ · `}
        {describeResults(query, data)} · {formatBasis(baseDate, fetchedAt)}
      </p>
      <p className="credit">
        {ADULT_NOTICE}
        {data.posterFilter === "on" && ` ${POSTER_ONLY_NOTICE}`}
        {data.posterFilter === "failed" && ` ${POSTER_CHECK_FAILED_NOTICE}`}
      </p>
      {data.movies.length > 0 ? (
        <>
          <div className="results-head" aria-hidden="true">
            {Object.values(SEARCH_COLUMNS).map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <ul className="results">
            {data.movies.map((movie) => (
              <SearchRow
                key={movie.kobisMovieCd}
                movie={movie}
                today={today}
                list={list}
                news={news.get(movie.kobisMovieCd)}
              />
            ))}
          </ul>
        </>
      ) : isPastEnd ? (
        <p>
          없는 쪽입니다. <Link href={searchHref(query, [])}>첫 쪽으로 가기</Link>
        </p>
      ) : data.total > 0 ? (
        <p>
          이 쪽에는 표시할 영화가 없습니다.
          {data.nextStart !== null && " ‘다음’을 누르면 이어서 찾습니다."}
        </p>
      ) : (
        <p>찾는 영화가 없습니다. 개봉연도를 바꾸거나 다른 검색어를 넣어 보세요.</p>
      )}
      {!isPastEnd && <Pager query={query} nextStart={data.nextStart} />}
      {!isSample && data.movies.length > 0 && (
        <>
          <p className="credit">
            포스터·감독·주연배우·예고편 출처: TMDB, YouTube / 관련 기사 출처: 네이버 검색결과
          </p>
          <TmdbLogo />
        </>
      )}
    </SourceSection>
  );
}

export function SearchView({
  query,
  results,
  list,
  currentYear,
  isSample,
}: SearchData & { currentYear: number; isSample: boolean }) {
  const { by, text, years } = query;
  const resultsKey = searchHref(query, query.starts);

  return (
    <>
      <h1>검색</h1>
      {/* key가 바뀌면 입력값도 주소의 조건으로 되돌립니다. */}
      <SearchForm
        key={`form:${searchHref(query, [])}`}
        by={by}
        text={text}
        years={years}
        currentYear={currentYear}
      />
      <Suspense
        key={`posters:${resultsKey}`}
        fallback={<PosterStripSkeleton title={POSTER_TITLE} />}
      >
        <PosterStrip title={POSTER_TITLE} list={list} isSample={isSample} />
      </Suspense>
      <Suspense key={`results:${resultsKey}`} fallback={<Skeleton lines={5} />}>
        <SearchResults query={query} results={results} list={list} />
      </Suspense>
    </>
  );
}
