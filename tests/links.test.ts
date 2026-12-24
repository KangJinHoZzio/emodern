import { describe, expect, it } from "vitest";
import { readLinks } from "@/matching/links";

describe("직접 확인한 연결 파일", () => {
  it("파일이 없으면 빈 목록이다", () => {
    expect(readLinks("data/matching/없는-파일.json")).toEqual([]);
  });
  it("예시 파일을 읽는다", () => {
    expect(readLinks("data/matching/movie-links.example.json")).toMatchObject([
      { kobisMovieCd: "00000001", tmdbId: 1, decision: "confirmed" },
      { kobisMovieCd: "00000002", tmdbId: null, decision: "rejected" },
    ]);
  });
});
