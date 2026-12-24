import type { ReactNode } from "react";
import { TmdbLogo } from "@/components/TmdbLogo";
import { KOBIS_NOTICE, SAMPLE_CREDIT } from "@/config/notices";

const SOURCES = {
  kobis: { title: "국내 흥행·개봉 정보", credit: `출처: 영화진흥위원회 ${KOBIS_NOTICE}` },
  tmdb: { title: "포스터·영문 정보", credit: "출처: TMDB" },
  naver: { title: "관련 뉴스", credit: "출처: 네이버 검색결과" },
  naverTrend: { title: "검색 관심도", credit: "출처: 네이버 검색어 트렌드" },
} as const;

/** 출처별 영역. 한 영역에는 한 출처의 값만 넣습니다. 샘플에는 실제 출처를 붙이지 않습니다. */
export function SourceSection({
  source,
  title = SOURCES[source].title,
  isSample,
  isBoxed = true,
  children,
}: {
  source: keyof typeof SOURCES;
  title?: string;
  isSample: boolean;
  /** false면 상자를 없애고 출처를 제목과 같은 줄 오른쪽에 둡니다. */
  isBoxed?: boolean;
  children: ReactNode;
}) {
  const { credit } = SOURCES[source];
  const creditLine = (
    <>
      <p className="credit">{isSample ? SAMPLE_CREDIT : credit}</p>
      {source === "tmdb" && !isSample && <TmdbLogo />}
    </>
  );
  if (!isBoxed) {
    return (
      <section className="source source-plain" aria-label={title}>
        <div className="source-header">
          <h2>{title}</h2>
          <div className="source-credit">{creditLine}</div>
        </div>
        {children}
      </section>
    );
  }
  return (
    <section className={`source source-${source}`} aria-label={title}>
      <h2>{title}</h2>
      {children}
      {creditLine}
    </section>
  );
}
