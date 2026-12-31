import Link from "next/link";
import type { ReactNode } from "react";
import { SMALL_RELEASE_SCREENS } from "@/config/metrics";
import { SMALL_RELEASE_NOTICE } from "@/config/notices";
import { formatMonthDay } from "@/lib/dates";
import { formatCount, formatTenth } from "@/lib/format";
import { audiencePerScreen } from "@/lib/metrics";
import type { BoxOfficeEntry } from "@/types/movie";

/**
 * 전일 순위 10편. 실제 데이터에서는 KOBIS 값만 표시합니다.
 * renderPoster로 TMDB 포스터를 넣지 마세요. 샘플 포스터나 제목으로 그린 그림만 넣습니다.
 */
export function BoxOfficeTable({
  entries,
  baseDate,
  renderPoster,
  isLinked = true,
}: {
  entries: BoxOfficeEntry[];
  baseDate: string;
  renderPoster?: (entry: BoxOfficeEntry) => ReactNode;
  /** 상세 화면이 없는 곳에서는 false */
  isLinked?: boolean;
}) {
  if (entries.length === 0) return <p>표시할 순위가 없습니다.</p>;
  return (
    // 좁은 화면에서 CSS로 카드처럼 배치해도 표로 읽히도록 role을 직접 지정합니다.
    <table role="table" className={renderPoster && "has-posters"}>
      <caption>스크린당 관객수: {formatMonthDay(baseDate)} 하루, 전국, 관객수÷스크린수</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            순위
          </th>
          {renderPoster && (
            <th scope="col" role="columnheader">
              포스터
            </th>
          )}
          <th scope="col" role="columnheader">
            영화
          </th>
          <th scope="col" role="columnheader" className="number">
            관객수
          </th>
          <th scope="col" role="columnheader" className="number">
            스크린수
          </th>
          <th scope="col" role="columnheader" className="number">
            상영횟수
          </th>
          <th scope="col" role="columnheader" className="number">
            스크린당 관객수
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {entries.map((entry) => {
          const perScreen = audiencePerScreen(entry);
          return (
            <tr key={entry.kobisMovieCd} role="row">
              <td role="cell">
                <span className="rank">{entry.rank}</span>
              </td>
              {renderPoster && (
                <td role="cell" className="cell-poster">
                  {renderPoster(entry)}
                </td>
              )}
              <th scope="row" role="rowheader">
                {isLinked ? (
                  <Link href={`/movies/${entry.kobisMovieCd}`} className="movie-link">
                    {entry.title}
                  </Link>
                ) : (
                  entry.title
                )}
                {entry.screens < SMALL_RELEASE_SCREENS && (
                  <span className="badge">{SMALL_RELEASE_NOTICE}</span>
                )}
              </th>
              <td role="cell" className="number" data-label="관객수">
                {formatCount(entry.audience)}명
              </td>
              <td role="cell" className="number" data-label="스크린수">
                {formatCount(entry.screens)}개
              </td>
              <td role="cell" className="number" data-label="상영횟수">
                {formatCount(entry.showings)}회
              </td>
              <td role="cell" className="number" data-label="스크린당 관객수">
                {perScreen === null ? "-" : `${formatTenth(perScreen)}명`}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
