import { use, useState } from "react";
import { loadKobisMovie, loadMovieNews, loadTmdbDetails } from "@/server/movies";
import type { Fetched, KobisMovie } from "@/types/movie";
import { MovieView } from "@/views/MovieView";

function Loaded({ found }: { found: Promise<Fetched<KobisMovie> | null> }) {
  const kobis = use(found);
  if (!kobis) throw new Error("없는 영화코드");
  return <Details kobis={kobis} />;
}

function Details({ kobis }: { kobis: Fetched<KobisMovie> }) {
  const [data] = useState(() => ({
    details: loadTmdbDetails(kobis.data),
    news: loadMovieNews(kobis.data.title),
  }));
  return <MovieView kobis={kobis} {...data} />;
}

export default function MovieScreen({ movieCd }: { movieCd: string }) {
  const [found] = useState(() => loadKobisMovie(movieCd));
  return <Loaded found={found} />;
}
