import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadKobisMovie, loadMovieNews, loadTmdbDetails } from "@/server/movies";
import { MovieView } from "@/views/MovieView";

export const metadata: Metadata = { title: "영화 상세" };

export default async function MovieDetailPage({ params }: PageProps<"/movies/[movieCd]">) {
  const { movieCd } = await params;
  const kobis = await loadKobisMovie(movieCd);
  if (!kobis) notFound();
  return (
    <MovieView
      kobis={kobis}
      details={loadTmdbDetails(kobis.data)}
      news={loadMovieNews(kobis.data.title)}
    />
  );
}
