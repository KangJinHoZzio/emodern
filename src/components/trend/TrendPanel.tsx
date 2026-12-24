"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useLines, useSeen } from "@/components/trend/useLines";
import { formatBasis, formatMonthDay } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import { buildTrend, missingLabel } from "@/lib/trend";
import type { Trend, TrendLine } from "@/types/movie";

const TrendPlayer = dynamic(() => import("@/components/trend/TrendPlayer"), { ssr: false });

function DailyTable({ trend, movieCd, openDate }: { trend: Trend; movieCd: string; openDate: string }) {
  const ranks = trend.movies.find((movie) => movie.kobisMovieCd === movieCd)?.ranks;
  return (
    <details className="flow-table">
      <summary>날짜별 값 보기</summary>
      <ul>
        {trend.dates.map((date, index) => {
          const count = trend.audience[index] ?? null;
          return (
            <li key={date}>
              <span>{formatMonthDay(date)}</span>
              <span>{ranks?.[index] ? `${ranks[index]}위` : missingLabel(date, openDate)}</span>
              <span className="number">{count === null ? "-" : `${formatCount(count)}명`}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** 화면에 들어오면 조회를 시작하고, 받은 날까지 그려 나갑니다. 결과는 저장하지 않습니다. */
export function TrendPanel({
  movieCd,
  openDate,
  isAuto,
}: {
  movieCd: string;
  openDate: string;
  /** false면 버튼을 눌러야 조회합니다. */
  isAuto: boolean;
}) {
  const { ref, isSeen } = useSeen<HTMLDivElement>();
  const [isRequested, setIsRequested] = useState(false);
  const isStarted = isRequested || (isAuto && isSeen);
  const { lines, fetchedAt, error, retry } = useLines<TrendLine>(
    `/api/movies/${encodeURIComponent(movieCd)}/trend`,
    isStarted,
  );

  if (!isAuto && !isRequested) {
    return (
      <div ref={ref} className="trend-panel">
        <button type="button" onClick={() => setIsRequested(true)}>
          이번 달 순위 보기
        </button>
      </div>
    );
  }

  const dates = lines.flatMap((line) => ("dates" in line ? line.dates : []));
  const days = lines.flatMap((line) => ("entries" in line ? [line.entries] : []));
  const trend = buildTrend(movieCd, dates, days);
  const isMissing =
    fetchedAt !== null && !trend.movies.some((movie) => movie.kobisMovieCd === movieCd);

  if (error !== null) {
    return (
      <div ref={ref} className="trend-panel">
        <p role="alert">{error}</p>
        <button type="button" onClick={retry}>
          다시 불러오기
        </button>
      </div>
    );
  }
  return (
    <div ref={ref} className="trend-panel">
      {isMissing ? (
        <p>
          {formatMonthDay(dates[0] ?? "")}~{formatMonthDay(dates.at(-1) ?? "")}에 전국 10위 안에 든
          날이 없습니다.
        </p>
      ) : (
        <div className="trend-player">
          {dates.length > 0 && (
            <TrendPlayer trend={trend} kobisMovieCd={movieCd} openDate={openDate} />
          )}
        </div>
      )}
      {fetchedAt !== null && !isMissing && (
        <DailyTable trend={trend} movieCd={movieCd} openDate={openDate} />
      )}
      <p className="credit">
        {fetchedAt === null
          ? `자료를 받는 중입니다${dates.length ? ` (${days.length}/${dates.length}일)` : ""}`
          : `전국 일별 10위까지의 자료입니다. ${formatBasis(dates.at(-1) ?? null, fetchedAt)}`}
      </p>
    </div>
  );
}
