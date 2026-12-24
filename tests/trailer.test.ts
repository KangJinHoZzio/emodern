import { describe, expect, it } from "vitest";
import { pickOfficialTrailers, pickTrailer, type TmdbVideo } from "@/server/tmdb/trailer";

const video = (key: string, changes: Partial<TmdbVideo> = {}): TmdbVideo => ({
  key: key.padEnd(11, "_"),
  site: "YouTube",
  type: "Trailer",
  name: key,
  official: true,
  iso_639_1: "ko",
  published_at: "2026-01-01T00:00:00.000Z",
  ...changes,
});
const pick = (...videos: TmdbVideo[]) => pickTrailer(videos)?.name ?? null;

describe("예고편 선택", () => {
  it("본예고편, 한국어, 공식, 최신 순으로 고른다", () => {
    const teaser = video("teaser", { type: "Teaser" });
    const english = video("english", { iso_639_1: "en" });
    const fan = video("fan", { official: false });
    const old = video("old", { published_at: "2025-01-01T00:00:00.000Z" });
    expect(pick(teaser, english, fan, old, video("best"))).toBe("best");
    expect(pick(teaser, english, fan, old)).toBe("old");
    expect(pick(teaser, english, fan)).toBe("fan");
    expect(pick(teaser, english)).toBe("english");
    expect(pick(teaser)).toBe("teaser");
  });
  it("YouTube가 아니거나 예고편이 아니거나 ID 형식이 틀리면 뺀다", () => {
    expect(
      pick(
        video("vimeo", { site: "Vimeo" }),
        video("clip", { type: "Clip" }),
        video("bad", { key: "../../watch" }),
      ),
    ).toBeNull();
    expect(pick()).toBeNull();
  });
});

it("공식 예고편만 같은 순서로 모은다", () => {
  const picked = pickOfficialTrailers([
    video("teaser", { type: "Teaser" }),
    video("fan", { official: false }),
    video("trailer"),
    video("clip", { type: "Clip" }),
  ]);
  expect(picked.map(({ name }) => name)).toEqual(["trailer", "teaser"]);
});
