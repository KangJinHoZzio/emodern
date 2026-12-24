import type { Review } from "@/types/movie";

const EXCERPT_LENGTH = 180;

/** 태그, 주소, 마크다운 기호를 빼고 앞부분만 남깁니다. */
export function toExcerpt(content: string): string {
  const text = content
    .replace(/<[^>]*>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_#>`~|]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const letters = [...text];
  return letters.length > EXCERPT_LENGTH
    ? `${letters.slice(0, EXCERPT_LENGTH).join("").trimEnd()}…`
    : text;
}

/** 점수를 매긴 리뷰를 만족(7점 이상), 보통(5~6점대), 불만족(5점 미만)으로 셉니다. */
export function countSatisfaction(reviews: Review[]) {
  const scores = reviews.flatMap(({ score }) => (score === null ? [] : [score]));
  const good = scores.filter((score) => score >= 7).length;
  const bad = scores.filter((score) => score < 5).length;
  return { total: scores.length, good, fair: scores.length - good - bad, bad };
}
