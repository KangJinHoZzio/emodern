import type { Trailer } from "@/types/movie";

export interface TmdbVideo {
  key: string;
  site: string;
  type: string;
  name: string;
  official: boolean;
  iso_639_1: string;
  published_at: string;
}

const TYPES = ["Trailer", "Teaser"];
const YOUTUBE_ID = /^[\w-]{11}$/;

/** 예고편만 골라 본예고편, 한국어, 공식 영상, 최신 순으로 놓습니다. */
function sortTrailers(videos: TmdbVideo[]): Trailer[] {
  return videos
    .filter(
      (video) =>
        video.site === "YouTube" && TYPES.includes(video.type) && YOUTUBE_ID.test(video.key),
    )
    .sort(
      (a, b) =>
        TYPES.indexOf(a.type) - TYPES.indexOf(b.type) ||
        Number(b.iso_639_1 === "ko") - Number(a.iso_639_1 === "ko") ||
        Number(b.official) - Number(a.official) ||
        b.published_at.localeCompare(a.published_at),
    )
    .map((video) => ({ youtubeId: video.key, name: video.name, isOfficial: video.official }));
}

/** 가장 앞선 영상 하나 */
export function pickTrailer(videos: TmdbVideo[]): Trailer | null {
  return sortTrailers(videos)[0] ?? null;
}

/** 공식 예고편 전부 */
export function pickOfficialTrailers(videos: TmdbVideo[]): Trailer[] {
  return sortTrailers(videos).filter((trailer) => trailer.isOfficial);
}
