import { asset } from "@/lib/asset";

/** public/tmdb-logo.svg는 TMDB가 제공하는 공식 로고 파일입니다. 색과 비율을 바꾸지 마세요. */
export function TmdbLogo() {
  return <img className="tmdb-logo" src={asset("/tmdb-logo.svg")} alt="TMDB" height={16} />;
}
