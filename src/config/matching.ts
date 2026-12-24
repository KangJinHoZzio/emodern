import type { MatchCriterion } from "@/types/matching";

/** 구성안의 시작값. 100편 검증 결과로 조정합니다. */
export const MATCH_WEIGHTS: Record<MatchCriterion, number> = {
  openDate: 30,
  director: 25,
  country: 15,
  title: 15,
  productionYear: 10,
  runtime: 5,
};

export const MATCH_TOLERANCE = {
  openDateDays: 7,
  productionYears: 1,
  runtimeMinutes: 5,
} as const;

/** 재개봉작으로 보고 직접 확인하는 기준 */
export const RERELEASE = {
  yearsAfterProduction: 3,
  daysAfterFirstRelease: 180,
} as const;

/** 영화 한 편당 비교할 TMDB 후보 수 */
export const MAX_CANDIDATES = 6;

export const MATCH_THRESHOLDS = {
  /** 이 점수 이상이고 2위와 minimumGap 이상 차이 나면 자동 연결 */
  auto: 80,
  /** 이 점수 미만이면 미연결 */
  review: 50,
  minimumGap: 15,
} as const;
