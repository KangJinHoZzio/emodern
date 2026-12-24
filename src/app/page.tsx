import { Suspense } from "react";
import { BoxOfficeTable } from "@/components/BoxOfficeTable";
import { PosterStrip, PosterStripSkeleton } from "@/components/PosterStrip";
import { Skeleton } from "@/components/Skeleton";
import { SourceSection } from "@/components/SourceSection";
import { PREVIOUS_DAY_NOTICE, SCREEN_LIMIT_NOTICE } from "@/config/notices";
import { formatBasis, previousDayInKorea } from "@/lib/dates";
import { getDataMode } from "@/server/env";
import { loadBoxOffice, loadBoxOfficePosters } from "@/server/movies";
import type { BoxOfficeEntry, Fetched } from "@/types/movie";

const POSTER_TITLE = "상영작 포스터";

async function BoxOffice({ boxOffice }: { boxOffice: Promise<Fetched<BoxOfficeEntry[]>> }) {
  const { data, baseDate, fetchedAt, source } = await boxOffice;
  const posters = source === "sample" ? (await loadBoxOfficePosters(data)).posters : undefined;
  return (
    <SourceSection source="kobis" isSample={source === "sample"}>
      <p>
        {formatBasis(baseDate, fetchedAt)}. {PREVIOUS_DAY_NOTICE}
      </p>
      <BoxOfficeTable
        entries={data}
        baseDate={baseDate ?? previousDayInKorea(new Date(fetchedAt))}
        posters={posters}
      />
      <p className="credit">{SCREEN_LIMIT_NOTICE}</p>
    </SourceSection>
  );
}

export default function BoxOfficePage() {
  // 포스터 줄과 순위표가 KOBIS 조회 한 번을 함께 씁니다.
  const boxOffice = loadBoxOffice();
  return (
    <>
      <h1>박스오피스</h1>
      <Suspense fallback={<PosterStripSkeleton title={POSTER_TITLE} />}>
        <PosterStrip
          title={POSTER_TITLE}
          list={boxOffice.then(({ data }) => loadBoxOfficePosters(data))}
          isSample={getDataMode() === "sample"}
        />
      </Suspense>
      <Suspense fallback={<Skeleton lines={10} />}>
        <BoxOffice boxOffice={boxOffice} />
      </Suspense>
    </>
  );
}
