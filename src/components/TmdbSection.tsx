import { use } from "react";
import { People } from "@/components/People";
import { Poster } from "@/components/Poster";
import { Satisfaction } from "@/components/Satisfaction";
import { SourceSection } from "@/components/SourceSection";
import { TrailerList } from "@/components/TrailerList";
import { LOAD_FAILED } from "@/config/notices";
import type { TmdbDetails } from "@/types/movie";

/** 매칭이 확정된 영화만 표시합니다. */
export function TmdbSection({ details }: { details: Promise<TmdbDetails> }) {
  const result = use(details);
  if (result.status === "hidden") return null;
  if (result.status === "failed") {
    return (
      <SourceSection source="tmdb" isSample={false}>
        <div className="tmdb-info">
          <Poster movie={null} />
          <p>{LOAD_FAILED}</p>
        </div>
      </SourceSection>
    );
  }
  const { movie, trailers, channel, score, reviews, reviewTotal } = result;
  const { data } = movie;
  const isSample = movie.source === "sample";
  return (
    <SourceSection source="tmdb" isSample={isSample}>
      <div className={trailers.length > 0 ? "tmdb-columns" : undefined}>
        <div>
          <div className="tmdb-info">
            <Poster movie={movie} />
            <div className="tmdb-details">
              <dl>
                <dt>영문 제목</dt>
                <dd>{data.titleEn ?? "정보 없음"}</dd>
                <dt>원제</dt>
                <dd>{data.titleOriginal}</dd>
              </dl>
              <People title="감독" people={data.directorPeople} isSample={isSample} />
              <People title="주연배우" people={data.leadActors} isSample={isSample} />
            </div>
          </div>
          {score && (
            <Satisfaction score={score} reviews={reviews} total={reviewTotal} isSample={isSample} />
          )}
        </div>
        {trailers.length > 0 && (
          <TrailerList trailers={trailers} channel={channel} isSample={isSample} />
        )}
      </div>
    </SourceSection>
  );
}
