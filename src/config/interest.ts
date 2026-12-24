/** 검색 관심도를 비교하는 영화 수. 네이버 검색어 트렌드가 한 번에 비교해 주는 최대 수입니다. */
export const INTEREST_MOVIES = 5;
/** 어제까지 며칠 동안의 검색을 더할지 */
export const INTEREST_DAYS = 7;
/** 네이버에 동시에 보낼 요청 수 */
export const INTEREST_LANES = 5;

export const GENDERS = [
  { id: "f", name: "여성" },
  { id: "m", name: "남성" },
] as const;

/** codes는 네이버의 나이 구간 번호 */
export const AGES = [
  { id: "13", name: "13~18세", codes: ["2"] },
  { id: "19", name: "19~29세", codes: ["3", "4"] },
  { id: "30", name: "30대", codes: ["5", "6"] },
  { id: "40", name: "40대", codes: ["7", "8"] },
  { id: "50", name: "50세 이상", codes: ["9", "10", "11"] },
] as const;

export type SegmentId = `${(typeof GENDERS)[number]["id"]}${(typeof AGES)[number]["id"]}`;

export const SEGMENTS = GENDERS.flatMap((gender) =>
  AGES.map((age) => ({
    id: `${gender.id}${age.id}` as SegmentId,
    name: `${gender.name} ${age.name}`,
    gender: gender.id,
    ages: age.codes,
  })),
);

/** 비중(%)이 min 이상이면 그 색을 씁니다. ink는 그 위의 글자색 */
export const INTEREST_STEPS = [
  { min: 60, color: "#ffa79c", ink: "#111111", label: "60% 이상" },
  { min: 45, color: "#f45b50", ink: "#111111", label: "45~60%" },
  { min: 30, color: "#bb4a40", ink: "#ffffff", label: "30~45%" },
  { min: 15, color: "#8a3c33", ink: "#ffffff", label: "15~30%" },
  { min: 0, color: "#5c2d26", ink: "#ffffff", label: "15% 미만" },
] as const;
