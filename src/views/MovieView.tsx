import { Suspense } from "react";
import { NewsSection } from "@/components/NewsSection";
import { RetentionButton } from "@/components/RetentionButton";
import { SourceSection } from "@/components/SourceSection";
import { TmdbSection } from "@/components/TmdbSection";
import { InterestPanel } from "@/components/trend/InterestPanel";
import { RegionPanel } from "@/components/trend/RegionPanel";
import { TrendPanel } from "@/components/trend/TrendPanel";
import { AUTO_TREND_DAYS } from "@/config/api";
import {
  daysBetween,
  formatBasis,
  isRetentionReady,
  previousDayInKorea,
  retentionReadyDate,
} from "@/lib/dates";
import type { Fetched, KobisMovie, News, TmdbDetails } from "@/types/movie";

export function MovieView({
  kobis,
  details,
  news,
}: {
  kobis: Fetched<KobisMovie>;
  details: Promise<TmdbDetails>;
  news: Promise<News>;
}) {
  const movie = kobis.data;
  const { openDate } = movie;
  const isSample = kobis.source === "sample";
  /** 개봉일부터 기준일(어제)까지의 일수. 개봉 전이면 음수 */
  const daysOpen =
    openDate === null
      ? null
      : daysBetween(openDate, previousDayInKorea(new Date(kobis.fetchedAt)));
  const isAuto = daysOpen !== null && daysOpen <= AUTO_TREND_DAYS;
  const isReady = openDate !== null && isRetentionReady(openDate, new Date(kobis.fetchedAt));

  return (
    <>
      <h1>{movie.title}</h1>
      <SourceSection source="kobis" isSample={isSample}>
        <p>{formatBasis(kobis.baseDate, kobis.fetchedAt)}</p>
        <div className="kobis-info">
          <dl>
            <dt>개봉일</dt>
            <dd>{openDate ?? "정보 없음"}</dd>
            <dt>국가</dt>
            <dd>{movie.countries.join(", ") || "정보 없음"}</dd>
            <dt>감독</dt>
            <dd>{movie.directors.map((director) => director.name).join(", ") || "정보 없음"}</dd>
            <dt>등급</dt>
            <dd>{movie.rating ?? "정보 없음"}</dd>
          </dl>
          <RetentionButton
            movieCd={movie.kobisMovieCd}
            initial={
              isReady
                ? null
                : { status: "notReady", readyDate: openDate && retentionReadyDate(openDate) }
            }
          />
        </div>
      </SourceSection>
      {/* TMDB가 느려도 KOBIS 영역을 먼저 보여줍니다. */}
      <Suspense fallback={<div className="tmdb-pending" />}>
        <TmdbSection details={details} />
      </Suspense>
      {openDate !== null && daysOpen !== null && daysOpen >= 0 && (
        <div className="flow-row">
          <SourceSection source="kobis" title="흥행 흐름" isSample={isSample}>
            <TrendPanel movieCd={movie.kobisMovieCd} openDate={openDate} isAuto={isAuto} />
          </SourceSection>
          <SourceSection source="kobis" title="지역별 관객수" isSample={isSample}>
            <RegionPanel movieCd={movie.kobisMovieCd} />
          </SourceSection>
        </div>
      )}
      {daysOpen !== null && daysOpen >= 0 && (
        <SourceSection source="naverTrend" isSample={isSample}>
          <InterestPanel movieCd={movie.kobisMovieCd} isAuto={isAuto} />
        </SourceSection>
      )}
      <Suspense>
        <NewsSection list={news} isSample={isSample} />
      </Suspense>
    </>
  );
}
