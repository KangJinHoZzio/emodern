import { People } from "@/components/People";
import { Poster } from "@/components/Poster";
import { Satisfaction } from "@/components/Satisfaction";
import { SourceSection } from "@/components/SourceSection";
import { TrailerList } from "@/components/TrailerList";
import { LOAD_FAILED } from "@/config/notices";
import { loadReviews, loadTmdbLink } from "@/server/movies";
import { getChannel } from "@/server/youtube/channel";
import { getSampleTrailers } from "@/server/sample/client";
import type { KobisMovie } from "@/types/movie";

/** 평가한 사람이 이보다 적으면 한두 명의 점수에 크게 흔들려 만족도를 보여주지 않습니다. */
const MIN_VOTES = 10;

/** 매칭이 확정된 영화만 표시합니다. */
export async function TmdbSection({ movie }: { movie: KobisMovie }) {
  const link = await loadTmdbLink(movie);
  if (link.status === "hidden") return null;
  if (link.status === "failed") {
    return (
      <SourceSection source="tmdb" isSample={false}>
        <div className="tmdb-info">
          <Poster movie={null} />
          <p>{LOAD_FAILED}</p>
        </div>
      </SourceSection>
    );
  }
  const { data, source } = link.movie;
  const isSample = source === "sample";
  const { score } = data;
  const { trailer, officialTrailers } = isSample ? getSampleTrailers() : data;
  const isRated = score !== null && score.votes >= MIN_VOTES;
  const [channel, { reviews, total }] = await Promise.all([
    trailer && !isSample ? getChannel(trailer.youtubeId) : null,
    isRated ? loadReviews(data.tmdbId) : { reviews: [], total: 0 },
  ]);
  const others = officialTrailers.filter(({ youtubeId }) => youtubeId !== trailer?.youtubeId);
  return (
    <SourceSection source="tmdb" isSample={isSample}>
      <div className={trailer ? "tmdb-columns" : undefined}>
        <div>
          <div className="tmdb-info">
            <Poster movie={link.movie} />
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
          {isRated && (
            <Satisfaction score={score} reviews={reviews} total={total} isSample={isSample} />
          )}
        </div>
        {trailer && (
          <TrailerList trailers={[trailer, ...others]} channel={channel} isSample={isSample} />
        )}
      </div>
    </SourceSection>
  );
}
