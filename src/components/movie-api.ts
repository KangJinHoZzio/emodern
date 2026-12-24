export type MovieApi = "retention" | "trend" | "regions" | "interest";

/** GitHub Pages용 빌드에는 서버가 없어 src/static/movie-api.ts로 바꿔 넣습니다(next.config.ts). */
export function requestMovieApi(
  movieCd: string,
  api: MovieApi,
  signal?: AbortSignal,
): Promise<Response> {
  return fetch(`/api/movies/${encodeURIComponent(movieCd)}/${api}`, { signal });
}
