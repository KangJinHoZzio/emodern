import { describe, expect, it } from "vitest";
import { MATCH_WEIGHTS } from "@/config/matching";
import { countryNameFromIso } from "@/lib/countries";
import { decideMatch } from "@/matching/decide";
import { scoreCandidate } from "@/matching/score";
import type { MatchCandidate, ReviewReason } from "@/types/matching";
import type { KobisMovie, TmdbMovie } from "@/types/movie";

const kobis: KobisMovie = {
  kobisMovieCd: "00000001",
  title: "가상 영화: 첫 번째",
  titleEn: "Imaginary Film",
  titleOriginal: null,
  openDate: "2026-12-10",
  productionYear: 2026,
  runtimeMinutes: 120,
  countries: ["한국"],
  directors: [{ name: "가온별", nameEn: "GA On Byeol" }],
  rating: null,
};
const tmdb: TmdbMovie = {
  tmdbId: 1,
  titleKo: "가상영화 첫번째",
  titleEn: "Imaginary Film",
  titleOriginal: "가상영화 첫번째",
  posterPath: null,
  koreaReleaseDates: ["2026-12-09"],
  releaseYear: 2026,
  runtimeMinutes: 118,
  countries: ["한국", "미국"],
  directors: ["On-byeol Ga"],
  directorPeople: [],
  leadActors: [],
  trailer: null,
  officialTrailers: [],
  score: null,
};
const candidate = (
  total: number,
  reviewReasons: ReviewReason[] = [],
  tmdbId = total,
): MatchCandidate => ({
  tmdbId,
  total,
  reviewReasons,
  breakdown: { openDate: 0, director: 0, country: 0, title: 0, productionYear: 0, runtime: 0 },
});

describe("매칭 채점", () => {
  it("항목별 점수의 합은 100점이다", () => {
    expect(Object.values(MATCH_WEIGHTS).reduce((sum, weight) => sum + weight, 0)).toBe(100);
  });
  it("제목 띄어쓰기와 감독 이름 순서가 달라도 만점이다", () => {
    expect(scoreCandidate(kobis, tmdb)).toMatchObject({ total: 100, reviewReasons: [] });
  });
  it("허용 범위의 경계를 지킨다", () => {
    const at = scoreCandidate(kobis, {
      ...tmdb,
      koreaReleaseDates: ["2026-12-17"],
      releaseYear: 2025,
      runtimeMinutes: 125,
    });
    expect(at.total).toBe(100);
    const over = scoreCandidate(kobis, {
      ...tmdb,
      koreaReleaseDates: ["2026-12-18"],
      releaseYear: 2024,
      runtimeMinutes: 126,
    });
    expect(over.breakdown).toMatchObject({ openDate: 0, productionYear: 0, runtime: 0 });
  });
  it("감독이나 국가가 불일치하면 직접 확인 대상으로 표시한다", () => {
    expect(
      scoreCandidate(kobis, { ...tmdb, directors: ["Someone Else"] }).reviewReasons,
    ).toEqual(["director"]);
    expect(scoreCandidate(kobis, { ...tmdb, countries: ["일본"] }).reviewReasons).toEqual([
      "country",
    ]);
  });
  it("감독 이름은 한글과 영문 중 하나만 같아도 일치로 본다", () => {
    const score = (nameKo: string, nameEn: string | null, directors: string[]) =>
      scoreCandidate(
        { ...kobis, directors: [{ name: nameKo, nameEn }] },
        { ...tmdb, directors },
      ).breakdown.director;
    expect(score("가온별", null, ["가온별"])).toBe(25);
    expect(score("가온별", "GA On-byeol", ["佳温星", "On-byeol Ga"])).toBe(25);
    expect(score("우카시 견본", "Lukasz Sample", ["우카슈 견본", "Łukasz Sample"])).toBe(25);
    expect(score("가온별", "GA On-byeol", ["나래별", "Narae Byeol"])).toBe(0);
  });
  it("정보가 없는 것은 불일치로 보지 않는다", () => {
    const result = scoreCandidate(kobis, { ...tmdb, directors: [] });
    expect(result).toMatchObject({ total: 75, reviewReasons: [] });
  });
  it("재개봉작을 직접 확인 대상으로 표시한다", () => {
    expect(scoreCandidate({ ...kobis, productionYear: 2010 }, tmdb).reviewReasons).toEqual([
      "rerelease",
    ]);
    const twice = { ...tmdb, koreaReleaseDates: ["2025-01-01", "2026-12-10"] };
    expect(scoreCandidate(kobis, twice).reviewReasons).toEqual(["rerelease"]);
  });
  it("국가 코드를 KOBIS 표기로 바꾼다", () => {
    expect(["KR", "US", "HK", "GB"].map(countryNameFromIso)).toEqual([
      "한국",
      "미국",
      "홍콩",
      "영국",
    ]);
  });
});

describe("매칭 판정", () => {
  it("80점 이상이고 2위와 15점 이상 차이 나면 자동 연결한다", () => {
    expect(decideMatch([candidate(65), candidate(80)])).toEqual({ decision: "auto", tmdbId: 80 });
    expect(decideMatch([candidate(80)]).decision).toBe("auto");
  });
  it("후보 간 점수 차가 15점 미만이면 직접 확인으로 보낸다", () => {
    expect(decideMatch([candidate(90), candidate(80)]).decision).toBe("review");
  });
  it("80점 이상이어도 감독·국가 불일치나 재개봉이면 직접 확인으로 보낸다", () => {
    expect(decideMatch([candidate(85, ["country"])]).decision).toBe("review");
  });
  it("50점 미만이면 연결하지 않는다", () => {
    expect(decideMatch([candidate(50)]).decision).toBe("review");
    expect(decideMatch([candidate(45)])).toEqual({ decision: "unlinked", tmdbId: null });
    expect(decideMatch([])).toEqual({ decision: "unlinked", tmdbId: null });
  });
});
