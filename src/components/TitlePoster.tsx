import type { CSSProperties } from "react";

/** 순위가 이웃한 영화끼리 색이 겹치지 않게 놓은 색상값(hsl의 h) */
const HUES = [228, 10, 150, 45, 275, 195, 95, 25, 325, 175];

/**
 * 영화 제목으로 그린 그림. 샘플 포스터(public/sample/posters)와 같은 모양입니다.
 * KOBIS는 포스터를 주지 않고 KOBIS 영역에 TMDB 포스터를 섞을 수 없어 대신 씁니다.
 * 제목은 늘 옆에 따로 있으므로 화면 낭독기에서는 숨깁니다.
 */
export function TitlePoster({ title, rank }: { title: string; rank: number }) {
  const hue = HUES[(rank - 1) % HUES.length] ?? 0;
  return (
    <span className="poster title-poster" style={{ "--hue": hue } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 400 600">
        <circle cx={rank % 2 ? 270 : 130} cy="180" r="72" />
        <path d="M0 302 Q100 234 200 290 T400 286 V600 H0Z" />
        <path d="M0 360 Q130 320 260 365 T400 350 V600 H0Z" />
      </svg>
      <span>{title}</span>
    </span>
  );
}
