import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MovieLink } from "@/types/matching";

const LINKS_FILE = "data/matching/movie-links.json";

/** 연결 파일은 저장소에 올리지 않으므로 없으면 직접 확인한 연결이 없는 것으로 봅니다. */
export function readLinks(file: string): MovieLink[] {
  try {
    return JSON.parse(
      readFileSync(join(/* turbopackIgnore: true */ process.cwd(), file), "utf8"),
    ) as MovieLink[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

let links: MovieLink[] | undefined;

/** 직접 확인한 연결. 자동 판정보다 항상 우선합니다. */
export function findManualLink(kobisMovieCd: string): MovieLink | undefined {
  links ??= readLinks(LINKS_FILE);
  return links.find((link) => link.kobisMovieCd === kobisMovieCd);
}
