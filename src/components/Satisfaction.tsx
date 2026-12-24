import { formatCount, formatTenth } from "@/lib/format";
import { countSatisfaction } from "@/lib/reviews";
import type { Review, TmdbMovie } from "@/types/movie";

const REVIEW_COUNT = 3;

const LEVELS = [
  { id: "good", name: "만족", range: "7점 이상" },
  { id: "fair", name: "보통", range: "5~6점" },
  { id: "bad", name: "불만족", range: "5점 미만" },
] as const;

/** TMDB 이용자의 평점과 평. 실제로 관람했는지는 TMDB가 확인하지 않습니다. */
export function Satisfaction({
  score,
  reviews,
  total,
  isSample,
}: {
  score: NonNullable<TmdbMovie["score"]>;
  reviews: Review[];
  total: number;
  isSample: boolean;
}) {
  const counts = countSatisfaction(reviews);
  return (
    <div className="satisfaction">
      <h3>관람 만족도</h3>
      <div className="satisfaction-summary">
        <div>
          <p className="score">
            <strong>{formatTenth(score.average)}</strong> / 10점
          </p>
          <div className="score-bar">
            <span style={{ width: `${score.average * 10}%` }} />
          </div>
          <p className="credit">{isSample ? "가상 이용자" : "TMDB 이용자"} {formatCount(score.votes)}명의 평균</p>
        </div>
        {counts.total > 0 && (
          <div>
            <p>리뷰 {counts.total}건의 점수</p>
            <div className="level-bar" aria-hidden="true">
              {LEVELS.map(
                ({ id }) =>
                  counts[id] > 0 && (
                    <span key={id} className={`level-${id}`} style={{ flexGrow: counts[id] }} />
                  ),
              )}
            </div>
            <ul className="level-legend">
              {LEVELS.map(({ id, name, range }) => (
                <li key={id}>
                  <span className={`level-${id}`} />
                  {name} {counts[id]}건 <small>({range})</small>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {reviews.length > 0 && (
        <>
          <h3>최근 평</h3>
          <ul className="reviews">
            {reviews.slice(0, REVIEW_COUNT).map((review) => (
              <li key={review.id}>
                <p className="review-meta">
                  <strong>{review.score === null ? "점수 없음" : `${review.score}점`}</strong>{" "}
                  {review.author} · {review.date}
                </p>
                <p className="review-text">{review.excerpt}</p>
                {!isSample && (
                  <a href={review.url} target="_blank" rel="noopener">
                    TMDB에서 전체 보기
                  </a>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {!isSample && (
        <p className="credit">
          TMDB 이용자의 평가이며 실제 관람 여부는 확인되지 않습니다.
          {reviews.length > 0 &&
            ` 전체 리뷰 ${formatCount(total)}건은 원문 그대로이며 줄거리가 드러날 수 있습니다.`}
        </p>
      )}
    </div>
  );
}
