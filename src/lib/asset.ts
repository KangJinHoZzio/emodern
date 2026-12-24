/** 사이트가 놓인 하위 경로. GitHub Pages에서는 /emodern, 그 밖에는 빈 값입니다. */
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** public 폴더의 파일 주소. Link와 달리 그림 주소에는 하위 경로가 자동으로 붙지 않습니다. */
export function asset(path: string): string {
  return `${BASE_PATH}${path}`;
}

/** 폼은 Link를 거치지 않으므로 정적 사이트의 폴더 주소에 맞춰 직접 적습니다. */
export const SEARCH_ACTION = BASE_PATH ? `${BASE_PATH}/search/` : "/search";
