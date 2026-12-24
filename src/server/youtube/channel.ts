import "server-only";
import { TMDB_CACHE_SECONDS } from "@/config/api";

export interface Channel {
  name: string;
  url: string;
}

const TIMEOUT_MS = 3000;

/** 영상을 올린 채널. 키가 필요 없는 YouTube oEmbed를 씁니다. 알 수 없으면 null */
export async function getChannel(youtubeId: string): Promise<Channel | null> {
  const url = new URL("https://www.youtube.com/oembed");
  url.search = new URLSearchParams({
    format: "json",
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
  }).toString();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: TMDB_CACHE_SECONDS },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { author_name?: string; author_url?: string };
    if (!body.author_name || !body.author_url?.startsWith("https://www.youtube.com/")) return null;
    return { name: body.author_name, url: body.author_url };
  } catch {
    return null;
  }
}
