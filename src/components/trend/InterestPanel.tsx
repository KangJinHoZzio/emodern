"use client";

import { useState } from "react";
import { useLines, useSeen } from "@/components/trend/useLines";
import { AGES, GENDERS, INTEREST_STEPS, SEGMENTS, type SegmentId } from "@/config/interest";
import { formatBasis, formatMonthDay } from "@/lib/dates";
import { interestStep } from "@/lib/interest";
import type { InterestLine } from "@/types/movie";

const TOO_FEW = "자료 적음";

/** 화면에 들어오면 조회하고, 받은 칸부터 채웁니다. 결과는 저장하지 않습니다. */
export function InterestPanel({
  movieCd,
  isAuto,
}: {
  movieCd: string;
  /** false면 버튼을 눌러야 조회합니다. */
  isAuto: boolean;
}) {
  const { ref, isSeen } = useSeen<HTMLDivElement>();
  const [isRequested, setIsRequested] = useState(false);
  const [picked, setPicked] = useState<SegmentId | null>(null);
  const { lines, fetchedAt, error, retry } = useLines<InterestLine>(
    `/api/movies/${encodeURIComponent(movieCd)}/interest`,
    isRequested || (isAuto && isSeen),
  );
  const basis = lines.find((line) => "movies" in line);
  const segments = SEGMENTS.map(({ id, name }) => {
    const line = lines.filter((item) => "segment" in item).find(({ segment }) => segment === id);
    return { id, name, isLoaded: line !== undefined, shares: line?.shares ?? null };
  });
  const top = segments
    .filter(({ shares }) => shares !== null)
    .sort((a, b) => (b.shares?.[0] ?? 0) - (a.shares?.[0] ?? 0))[0];
  // 고르기 전에는 이 영화의 비중이 가장 큰 층을 보여줍니다.
  const shown = segments.find(({ id }) => id === picked) ?? (fetchedAt === null ? undefined : top);

  if (!isAuto && !isRequested) {
    return (
      <div ref={ref}>
        <button type="button" onClick={() => setIsRequested(true)}>
          성별·나이대별 검색 비중 보기
        </button>
      </div>
    );
  }
  if (error !== null) {
    return (
      <div ref={ref}>
        <p role="alert">{error}</p>
        <button type="button" onClick={retry}>
          다시 불러오기
        </button>
      </div>
    );
  }
  return (
    <div ref={ref} className="interest">
      <p>
        관객수가 아니라 <strong>네이버 검색량</strong>으로 본 관심도입니다. 각 칸은 그 층이 비교
        영화들을 검색한 양 가운데 이 영화가 차지한 비중입니다.
      </p>
      <div className="interest-body">
        <div>
          <div className="interest-grid">
            <span />
            {AGES.map(({ id, name }) => (
              <span key={id} className="interest-age">
                {name}
              </span>
            ))}
            {GENDERS.map((gender) => (
              <div key={gender.id} className="interest-row">
                <span>{gender.name}</span>
                {segments
                  .filter(({ id }) => id.startsWith(gender.id))
                  .map(({ id, name, isLoaded, shares }) => {
                    const share = shares?.[0];
                    const step = share === undefined ? null : interestStep(share);
                    const text = !isLoaded
                      ? "…"
                      : share === undefined
                        ? TOO_FEW
                        : `${Math.round(share)}%`;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={`${name} ${text}`}
                        aria-pressed={id === shown?.id}
                        disabled={!isLoaded}
                        style={step ? { background: step.color, color: step.ink } : undefined}
                        onPointerEnter={(event) => event.pointerType === "mouse" && setPicked(id)}
                        onClick={() => setPicked(id)}
                      >
                        {text}
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>
          <ul className="region-legend">
            {INTEREST_STEPS.map(({ color, label }) => (
              <li key={label}>
                <span style={{ background: color }} />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="interest-detail">
          <h3>{shown ? `${shown.name}의 검색 비중` : "층별 검색 비중"}</h3>
          <ul>
            {basis?.movies.map(({ kobisMovieCd, title }, index) => {
              const share = shown?.shares?.[index];
              return (
                <li key={kobisMovieCd} data-own={index === 0 || undefined}>
                  <span>{title}</span>
                  <span className="number">{share === undefined ? "" : `${Math.round(share)}%`}</span>
                  <span className="interest-bar">
                    <span style={{ width: `${share ?? 0}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
          {shown?.isLoaded && shown.shares === null && <p>{TOO_FEW}</p>}
        </div>
      </div>
      {basis && (
        <details className="flow-table">
          <summary>비교한 검색어 보기</summary>
          <dl>
            {basis.movies.map(({ kobisMovieCd, title, keywords }) => (
              <div key={kobisMovieCd}>
                <dt>{title}</dt>
                <dd>{keywords.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <p className="credit">
        {fetchedAt === null || !basis
          ? `자료를 받는 중입니다 (${segments.filter(({ isLoaded }) => isLoaded).length}/${SEGMENTS.length}개 층)`
          : `${formatMonthDay(basis.from)}~${formatMonthDay(basis.to)} 검색 합계. 이 영화와 박스오피스 상위 영화를 비교했으며, 시리즈의 다른 편을 찾은 검색이 섞일 수 있습니다. 남녀나 나이대끼리의 검색량 차이는 알 수 없습니다. ${formatBasis(null, fetchedAt)}`}
      </p>
    </div>
  );
}
