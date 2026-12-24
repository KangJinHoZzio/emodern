import { MATCH_THRESHOLDS } from "@/config/matching";
import type { MatchCandidate, MatchDecision } from "@/types/matching";

/** 1위 후보를 판정합니다. 기준값은 MATCH_THRESHOLDS에 있습니다. */
export function decideMatch(candidates: MatchCandidate[]): {
  decision: MatchDecision;
  tmdbId: number | null;
} {
  const [best, second] = [...candidates].sort((a, b) => b.total - a.total);
  if (!best || best.total < MATCH_THRESHOLDS.review) return { decision: "unlinked", tmdbId: null };

  const isClear = !second || best.total - second.total >= MATCH_THRESHOLDS.minimumGap;
  const isAuto = best.total >= MATCH_THRESHOLDS.auto && isClear && best.reviewReasons.length === 0;
  return { decision: isAuto ? "auto" : "review", tmdbId: best.tmdbId };
}
