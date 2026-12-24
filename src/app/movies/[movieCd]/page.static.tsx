import type { Metadata } from "next";
import sample from "@data/sample/movies.json";
import { MovieScreen } from "@/static/screens";

export const metadata: Metadata = { title: "영화 상세" };
export const dynamicParams = false;

/** 샘플 영화마다 주소를 미리 만듭니다. */
export function generateStaticParams() {
  return sample.movies.map(({ movieCd }) => ({ movieCd }));
}

export default async function StaticMoviePage({ params }: { params: Promise<{ movieCd: string }> }) {
  const { movieCd } = await params;
  return <MovieScreen key={movieCd} movieCd={movieCd} />;
}
