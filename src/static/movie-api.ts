import { GET as interest } from "@/app/api/movies/[movieCd]/interest/route";
import { GET as regions } from "@/app/api/movies/[movieCd]/regions/route";
import { GET as retention } from "@/app/api/movies/[movieCd]/retention/route";
import { GET as trend } from "@/app/api/movies/[movieCd]/trend/route";
import type { requestMovieApi as request } from "@/components/movie-api";

const HANDLERS = { interest, regions, retention, trend };

/** 서버에 묻는 대신 같은 처리 함수를 브라우저에서 바로 부릅니다. */
export const requestMovieApi: typeof request = async (movieCd, api) =>
  HANDLERS[api](new Request(window.location.href), { params: Promise.resolve({ movieCd }) });
