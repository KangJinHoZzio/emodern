/** GitHub Pages용 빌드에서 src/server/live.ts 대신 쓰입니다. 실제 API 코드와 키 이름이 브라우저로 나가지 않습니다. */
function unavailable(): never {
  throw new Error("이 사이트에는 샘플 데이터만 있습니다");
}

export const findLinkedTmdbMovie = unavailable;
export const findLinkedTmdbMovieByCode = unavailable;
export const findLinkedTmdbMovieFromSearch = unavailable;
export const getChannel = unavailable;
export const getDailyAudience = unavailable;
export const getDailyBoxOffice = unavailable;
export const getKobisMovie = unavailable;
export const getSearchRatios = unavailable;
export const getTmdbReviews = unavailable;
export const hasNaverKeys = unavailable;
export const scanSearch = unavailable;
export const searchNews = unavailable;
