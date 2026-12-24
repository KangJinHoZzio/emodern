export type MatchDecision = "auto" | "review" | "unlinked";

export type MatchCriterion =
  | "openDate"
  | "director"
  | "country"
  | "title"
  | "productionYear"
  | "runtime";

/** 감독 불일치, 국가 불일치, 재개봉작 */
export type ReviewReason = "director" | "country" | "rerelease";

export interface MatchCandidate {
  tmdbId: number;
  total: number;
  /** 항목별로 얻은 점수 */
  breakdown: Record<MatchCriterion, number>;
  /** 하나라도 있으면 점수가 높아도 직접 확인합니다. */
  reviewReasons: ReviewReason[];
}

/** data/matching/movie-links.json의 한 줄. 직접 확인한 연결만 기록합니다. */
export interface MovieLink {
  kobisMovieCd: string;
  /** 해당하는 TMDB 영화가 없다고 확인했으면 null */
  tmdbId: number | null;
  decision: "confirmed" | "rejected";
  reason: string;
  /** YYYY-MM-DD */
  checkedAt: string;
}
