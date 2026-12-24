import { use } from "react";
import { CoverFlow } from "@/components/CoverFlow";
import { Poster } from "@/components/Poster";
import { SourceSection } from "@/components/SourceSection";
import { LOAD_FAILED } from "@/config/notices";
import type { PosterList } from "@/types/movie";

/** KOBIS 목록과 분리해 두는 TMDB 영역. KOBIS의 순위, 제목, 관객수를 넣지 마세요. */
export function PosterStrip({
  title,
  list,
  isSample,
}: {
  title: string;
  list: Promise<PosterList>;
  isSample: boolean;
}) {
  const { posters, hasFailure } = use(list);
  if (posters.length === 0 && !hasFailure) return null;
  return (
    <SourceSection source="tmdb" title={title} isSample={isSample} isBoxed={false}>
      {posters.length === 0 ? (
        <p>{LOAD_FAILED}</p>
      ) : (
        <CoverFlow
          covers={posters.map(({ kobisMovieCd, movie }) => ({
            id: kobisMovieCd,
            title: movie.data.titleKo ?? movie.data.titleOriginal,
            href: `/movies/${kobisMovieCd}`,
            poster: <Poster movie={movie} width={180} isDecorative isEager />,
          }))}
        />
      )}
    </SourceSection>
  );
}

/** 포스터가 늦게 와도 아래 목록이 크게 밀리지 않도록 자리를 잡아 둡니다. */
export function PosterStripSkeleton({ title }: { title: string }) {
  return (
    <section className="source source-plain poster-strip-loading" aria-busy="true">
      <h2>{title}</h2>
      <p>포스터를 불러오는 중입니다</p>
    </section>
  );
}
