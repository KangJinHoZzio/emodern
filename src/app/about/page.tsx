import type { Metadata } from "next";
import { TmdbLogo } from "@/components/TmdbLogo";
import { DEMO_NOTICE, KOBIS_NOTICE, TMDB_NOTICE } from "@/config/notices";

export const metadata: Metadata = { title: "서비스 정보" };

export default function AboutPage() {
  return (
    <>
      <h1>서비스 정보</h1>
      <p>{DEMO_NOTICE}입니다.</p>
      <section className="source">
        <h2>데이터 출처</h2>
        <p>국내 흥행·개봉 정보: 영화진흥위원회 {KOBIS_NOTICE}</p>
        <p>포스터·인물·평점·리뷰·영문 정보: TMDB</p>
        <TmdbLogo />
        <p lang="en">{TMDB_NOTICE}</p>
        <p>예고편: YouTube</p>
        <p>관련 뉴스: 네이버 검색결과</p>
        <p>검색 관심도: 네이버 검색어 트렌드</p>
        <p>지역별 관객수 지도: Natural Earth</p>
      </section>
    </>
  );
}
