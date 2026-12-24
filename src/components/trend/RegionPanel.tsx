"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useLines } from "@/components/trend/useLines";
import { REGIONS } from "@/config/regions";
import { formatBasis } from "@/lib/dates";
import type { RegionLine } from "@/types/movie";

const RegionMap = dynamic(() => import("@/components/trend/RegionMap"), { ssr: false });

/** 지도 윤곽을 먼저 보여주고, 버튼을 누르면 지역별로 받는 대로 채웁니다. */
export function RegionPanel({ movieCd }: { movieCd: string }) {
  const [isStarted, setIsStarted] = useState(false);
  const { lines, fetchedAt, error, retry } = useLines<RegionLine>(
    `/api/movies/${encodeURIComponent(movieCd)}/regions`,
    isStarted,
  );
  const basis = lines.find((line) => "date" in line);
  const regions = lines.filter((line) => "id" in line);

  return (
    <div className="region-panel">
      {error !== null && <p role="alert">{error}</p>}
      {(!isStarted || error !== null) && (
        <button type="button" onClick={isStarted ? retry : () => setIsStarted(true)}>
          {isStarted ? "다시 불러오기" : "어제 관객수로 지도 채우기"}
        </button>
      )}
      <RegionMap
        regions={regions}
        nationwide={basis?.nationwide ?? null}
        isDone={fetchedAt !== null}
      />
      {isStarted && error === null && (
        <p className="credit">
          {fetchedAt === null
            ? `자료를 받는 중입니다 (${regions.length}/${REGIONS.length}개 지역)`
            : `하루 관객수이며, 지역마다 10위까지의 자료입니다. 비중은 ${
                basis?.nationwide ? "전국 관객수" : "표시한 지역의 합계"
              } 기준입니다. ${formatBasis(basis?.date ?? null, fetchedAt)}`}
        </p>
      )}
      <p className="credit">지도: Natural Earth</p>
    </div>
  );
}
