import { Suspense, use } from "react";
import { BoxOfficeTable } from "@/components/BoxOfficeTable";
import { LiveBoxOffice } from "@/components/LiveBoxOffice";
import { Poster } from "@/components/Poster";
import { PosterStrip, PosterStripSkeleton } from "@/components/PosterStrip";
import { Skeleton } from "@/components/Skeleton";
import { SourceSection } from "@/components/SourceSection";
import { POSTER_TITLE, PREVIOUS_DAY_NOTICE, SCREEN_LIMIT_NOTICE } from "@/config/notices";
import { formatBasis, previousDayInKorea } from "@/lib/dates";
import type { BoxOfficeEntry, Fetched, PosterList } from "@/types/movie";

const TITLE = "박스오피스";

interface BoxOfficeData {
  boxOffice: Promise<Fetched<BoxOfficeEntry[]>>;
  list: Promise<PosterList>;
}

function BoxOffice({ boxOffice, list }: BoxOfficeData) {
  const { data, baseDate, fetchedAt, source } = use(boxOffice);
  const posters = source === "sample" ? use(list).posters : undefined;
  return (
    <SourceSection source="kobis" isSample={source === "sample"}>
      <p>
        {formatBasis(baseDate, fetchedAt)}. {PREVIOUS_DAY_NOTICE}
      </p>
      <BoxOfficeTable
        entries={data}
        baseDate={baseDate ?? previousDayInKorea(new Date(fetchedAt))}
        renderPoster={
          posters &&
          (({ kobisMovieCd }) => (
            <Poster
              movie={posters.find((poster) => poster.kobisMovieCd === kobisMovieCd)?.movie ?? null}
              width={48}
              isDecorative
            />
          ))
        }
      />
      <p className="credit">{SCREEN_LIMIT_NOTICE}</p>
    </SourceSection>
  );
}

export function BoxOfficeView({ boxOffice, list, isSample }: BoxOfficeData & { isSample: boolean }) {
  const content = (
    <>
      <Suspense fallback={<PosterStripSkeleton title={POSTER_TITLE} />}>
        <PosterStrip title={POSTER_TITLE} list={list} isSample={isSample} />
      </Suspense>
      <Suspense fallback={<Skeleton lines={10} />}>
        <BoxOffice boxOffice={boxOffice} list={list} />
      </Suspense>
    </>
  );
  if (isSample) return <LiveBoxOffice title={TITLE}>{content}</LiveBoxOffice>;
  return (
    <>
      <h1>{TITLE}</h1>
      {content}
    </>
  );
}
