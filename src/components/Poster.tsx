import Image from "next/image";
import { asset } from "@/lib/asset";
import type { Fetched, TmdbMovie } from "@/types/movie";

const PLACEHOLDER = "/poster-placeholder.svg";

/**
 * TMDB를 불러오지 못했거나 포스터가 없으면 기본 이미지를 표시합니다.
 * 바로 옆에 제목이 있으면 isDecorative로 화면 낭독기의 중복 읽기를 막습니다.
 */
export function Poster({
  movie,
  width = 200,
  isDecorative = false,
  isEager = false,
}: {
  movie: {
    data: Pick<TmdbMovie, "posterPath" | "titleOriginal">;
    source: Fetched<TmdbMovie>["source"];
  } | null;
  width?: number;
  isDecorative?: boolean;
  /** 화면 밖에 있다가 움직여 들어오는 포스터는 미리 받습니다. */
  isEager?: boolean;
}) {
  const posterPath = movie?.data.posterPath;
  const isLocal = movie?.source === "sample" || !posterPath;
  const src = !posterPath
    ? asset(PLACEHOLDER)
    : isLocal
      ? asset(posterPath)
      : `https://image.tmdb.org/t/p/w342${posterPath}`;
  const alt = posterPath ? `${movie?.data.titleOriginal} 포스터` : "포스터 없음";
  return (
    <Image
      className="poster"
      src={src}
      alt={isDecorative ? "" : alt}
      width={width}
      height={width * 1.5}
      unoptimized={isLocal}
      loading={isEager ? "eager" : "lazy"}
      draggable={false}
    />
  );
}
