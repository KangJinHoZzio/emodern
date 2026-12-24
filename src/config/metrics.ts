export const SMALL_RELEASE_SCREENS = 50;

/** 개봉일을 1일째로 셉니다. */
export const RETENTION_WEEKS = {
  first: { fromDay: 1, toDay: 7 },
  second: { fromDay: 8, toDay: 14 },
} as const;
